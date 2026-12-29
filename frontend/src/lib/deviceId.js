const KEY = 'geotend-device';

/**
 * A random id for this browser. It lets the server flag one phone checking in
 * several students, so it must survive logging out.
 */
export function getDeviceId() {
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}
