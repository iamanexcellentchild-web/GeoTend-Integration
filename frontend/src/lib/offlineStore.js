/**
 * Small per-user store for reading pages offline and for announcements
 * written offline. Tokens are never stored here, and logging out empties it.
 */

const PREFIX = 'geotend:';
const USER_KEY = `${PREFIX}user`;

function read(key, fallback = null) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // storage is full or blocked; the app still works online
  }
}

const scoped = (key) => {
  const user = read(USER_KEY);
  return user ? `${PREFIX}${user.id}:${key}` : null;
};

export const getUser = () => read(USER_KEY);
export const saveUser = (user) => write(USER_KEY, user);
export const forgetUser = () => localStorage.removeItem(USER_KEY);

export function get(key, fallback = null) {
  const name = scoped(key);
  return name ? read(name, fallback) : fallback;
}

export function set(key, value) {
  const name = scoped(key);
  return name ? write(name, value) : false;
}

export function clearAll() {
  Object.keys(localStorage)
    .filter((key) => key.startsWith(PREFIX))
    .forEach((key) => localStorage.removeItem(key));
}

/** Earlier versions kept login tokens and private API responses on the device. */
export function removeLegacyData() {
  Object.keys(localStorage)
    .filter((key) => key.startsWith('geotend_') || [
      'accessToken', 'refreshToken', 'geoRole', 'geoVerified', 'lastQrToken', 'lastSessionId',
    ].includes(key))
    .forEach((key) => localStorage.removeItem(key));
  if ('caches' in window) {
    caches.keys().then((names) => names.filter((name) => name.startsWith('geotend-')).forEach((name) => caches.delete(name)));
  }
}

// Announcements waiting to be sent. Attendance is never queued: it only counts
// while the student is in the room.
export const getQueue = () => get('queue', []);

export function enqueue(announcement) {
  return set('queue', [...getQueue(), { ...announcement, key: crypto.randomUUID() }]);
}

export function dequeue(key) {
  set('queue', getQueue().filter((item) => item.key !== key));
}

let syncing = false;

/** Send queued items in order. Anything not accepted stays in the queue. */
export async function syncQueue(sendItem) {
  if (syncing) return 0;
  syncing = true;
  let sent = 0;
  try {
    for (const { key, error: _, ...item } of getQueue()) {
      try {
        await sendItem(item);
        dequeue(key);
        sent += 1;
      } catch (error) {
        const refused = error.status >= 400 && error.status < 500 && ![401, 429].includes(error.status);
        if (!refused) break; // offline or busy: try the rest later
        set('queue', getQueue().map((queued) => (queued.key === key ? { ...queued, error: error.message } : queued)));
      }
    }
  } finally {
    syncing = false;
  }
  return sent;
}
