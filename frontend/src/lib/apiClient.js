/**
 * The only place that talks to the API.
 *
 * The access token is kept in memory, so it disappears with the tab and is
 * never written to storage. The refresh token is an HttpOnly cookie that this
 * code cannot read; the browser attaches it to /api/auth/ requests.
 */

export class ApiError extends Error {
  constructor(message, status = 0, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }

  /** The request never reached the server. */
  get isNetwork() {
    return this.status === 0;
  }
}

let accessToken = null;
let refreshing = null;
let onSessionEnd = () => {};

export function setAccessToken(token) {
  accessToken = token;
}

export function setSessionEndHandler(handler) {
  onSessionEnd = handler;
}

async function send(path, { method = 'GET', body } = {}) {
  const headers = { 'X-GeoTend-App': '1' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  try {
    return await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined || isForm ? body : JSON.stringify(body),
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.');
  }
}

const FIELD_NAMES = {
  matric_or_staff_id: 'Matric or staff number',
  enrol_code: 'Enrolment code',
  radius_m: 'Radius',
  duration_minutes: 'Duration',
  accuracy: 'Location',
};

/** Turn any Django REST Framework error body into one readable sentence. */
export function errorMessage(data, status) {
  if (status === 429) return 'Too many attempts. Wait a minute and try again.';
  if (status >= 500 && !data?.detail) return 'Something went wrong on the server. Try again shortly.';
  if (typeof data?.detail === 'string') return data.detail;
  if (Array.isArray(data?.detail)) return String(data.detail[0]);
  if (data && typeof data === 'object') {
    const [field, value] = Object.entries(data)[0] ?? [];
    const text = Array.isArray(value) ? value[0] : value;
    if (typeof text === 'string') {
      if (field === 'non_field_errors') return text;
      const name = FIELD_NAMES[field] ?? field.replaceAll('_', ' ');
      return `${name[0].toUpperCase()}${name.slice(1)}: ${text}`;
    }
  }
  return 'The request failed. Try again.';
}

async function toError(response) {
  const data = await response.json().catch(() => null);
  return new ApiError(errorMessage(data, response.status), response.status, data);
}

async function requestNewToken() {
  accessToken = null;
  const response = await send('/auth/refresh/', { method: 'POST' });
  if (!response.ok) throw await toError(response);
  accessToken = (await response.json()).access;
}

/**
 * Each refresh token works once. Calls in this tab share one request, and the
 * Web Lock makes other tabs wait so they use the new cookie, not the old one.
 */
export function refreshSession() {
  refreshing ??= (navigator.locks
    ? navigator.locks.request('geotend-refresh', requestNewToken)
    : requestNewToken()
  ).finally(() => { refreshing = null; });
  return refreshing;
}

async function request(path, options = {}) {
  let response = await send(path, options);
  // A 401 from login itself is a wrong password, not an expired token.
  const canRefresh = !path.startsWith('/auth/') || path === '/auth/me/';
  if (response.status === 401 && canRefresh) {
    try {
      await refreshSession();
    } catch (error) {
      if (error.status === 401) onSessionEnd();
      throw error;
    }
    response = await send(path, options);
  }
  if (!response.ok) throw await toError(response);
  return response;
}

export async function api(path, options) {
  const response = await request(path, options);
  return response.status === 204 ? null : response.json();
}

/** Fetch a private file with the login attached and hand it to the browser. */
export async function download(path, filename) {
  const blob = await (await request(path)).blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
