import { beforeEach, expect, test, vi } from 'vitest';
import { ApiError } from './apiClient';
import * as store from './offlineStore';

beforeEach(() => {
  localStorage.clear();
  store.saveUser({ id: 1 });
});

test('one user never sees what another saved', () => {
  store.set('history', ['mine']);
  store.saveUser({ id: 2 });
  expect(store.get('history')).toBeNull();
});

test('logging out clears data but keeps the device id', () => {
  localStorage.setItem('geotend-device', 'abc');
  store.set('history', ['mine']);
  store.clearAll();
  expect(Object.keys(localStorage)).toEqual(['geotend-device']);
});

test('tokens left by earlier versions are removed', () => {
  localStorage.setItem('accessToken', 'x');
  localStorage.setItem('geotend_analytics', 'x');
  store.removeLegacyData();
  expect(localStorage.length).toBe(1);
});

test('only published items leave the queue', async () => {
  ['ok', 'refused', 'offline', 'later'].forEach((title) => store.enqueue({ title }));
  const send = vi.fn(async ({ title }) => {
    if (title === 'refused') throw new ApiError('Not allowed', 403);
    if (title === 'offline') throw new ApiError('No connection');
  });
  expect(await store.syncQueue(send)).toBe(1);
  expect(store.getQueue().map(({ title, error }) => [title, error])).toEqual([
    ['refused', 'Not allowed'], ['offline', undefined], ['later', undefined],
  ]);
  expect(send).not.toHaveBeenCalledWith(expect.objectContaining({ key: expect.anything() }));
});
