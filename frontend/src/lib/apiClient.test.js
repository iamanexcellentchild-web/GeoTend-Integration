import { beforeEach, expect, test, vi } from 'vitest';
import { api, errorMessage, setAccessToken, setSessionEndHandler } from './apiClient';

const reply = (status, body = {}) => new Response(JSON.stringify(body), { status });
let ended;

beforeEach(() => {
  localStorage.clear();
  ended = vi.fn();
  setSessionEndHandler(ended);
  setAccessToken('old');
});

/** A server that only accepts the token "new". */
function serve(refreshStatus = 200) {
  const fetch = vi.fn(async (url, { headers }) => {
    if (url === '/api/auth/refresh/') return reply(refreshStatus, { access: 'new' });
    return headers.Authorization === 'Bearer new' ? reply(200, { ok: true }) : reply(401);
  });
  vi.stubGlobal('fetch', fetch);
  return () => fetch.mock.calls.filter(([url]) => url.includes('refresh')).length;
}

test('several expired requests share one refresh and then succeed', async () => {
  const refreshes = serve();
  const results = await Promise.all([api('/courses/'), api('/materials/'), api('/auth/me/')]);
  expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
  expect(refreshes()).toBe(1);
  expect(JSON.stringify(localStorage)).not.toContain('new');
});

test('a request made before the login is restored still works', async () => {
  serve();
  setAccessToken(null);
  await expect(api('/courses/')).resolves.toEqual({ ok: true });
});

test('a refused refresh ends the session', async () => {
  serve(401);
  await expect(api('/courses/')).rejects.toMatchObject({ status: 401 });
  expect(ended).toHaveBeenCalledOnce();
});

test('a wrong password does not try to refresh', async () => {
  const refreshes = serve();
  await expect(api('/auth/login/', { method: 'POST', body: {} })).rejects.toMatchObject({ status: 401 });
  expect(refreshes()).toBe(0);
});

test('losing the connection does not end the session', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
  await expect(api('/courses/')).rejects.toMatchObject({ isNetwork: true });
  expect(ended).not.toHaveBeenCalled();
});

test('error bodies become readable sentences', () => {
  expect(errorMessage({ detail: 'No' }, 400)).toBe('No');
  expect(errorMessage({ matric_or_staff_id: ['Taken.'] }, 400)).toBe('Matric or staff number: Taken.');
  expect(errorMessage(null, 502)).toMatch(/server/);
  expect(errorMessage({}, 429)).toMatch(/Too many/);
});
