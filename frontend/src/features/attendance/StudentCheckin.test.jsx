import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ApiError } from '../../lib/apiClient';
import * as api from '../../lib/api';
import { getCurrentPosition } from '../../lib/geolocation';
import StudentCheckin from './StudentCheckin';

vi.mock('../../lib/api');
vi.mock('../../lib/geolocation');

const checkIn = (token) => ({
  session: { course_code: 'CPE102' }, status: 'pending', qr_token: token, expires_in: 30,
});
// React re-renders when each act() ends, so move time in small steps.
async function wait(ms) {
  for (let left = ms; left >= 0; left -= 500) {
    await act(() => vi.advanceTimersByTimeAsync(Math.min(left, 500)));
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(getCurrentPosition).mockResolvedValue({ latitude: 1, longitude: 2, accuracy: 3 });
  vi.mocked(api.getMyCheckIn).mockResolvedValue({ status: 'pending', is_open: true });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.resetAllMocks(); });

const open = () => render(
  <MemoryRouter initialEntries={['/s/7']}>
    <Routes><Route path="/s/:id" element={<StudentCheckin />} /></Routes>
  </MemoryRouter>,
);

test('renews the code with a new location before it expires', async () => {
  vi.mocked(api.renewQr).mockResolvedValue(checkIn('one'));
  open();
  await wait(0);
  expect(screen.getByTestId('qr')).toBeTruthy();
  await wait(20_500);
  expect(api.renewQr).toHaveBeenCalledTimes(2);
  expect(getCurrentPosition).toHaveBeenCalledTimes(2);
});

test('hides an expired code and keeps retrying after the same error', async () => {
  vi.mocked(api.renewQr).mockResolvedValueOnce(checkIn('one')).mockRejectedValue(new ApiError('No connection'));
  open();
  await wait(0);
  await wait(31_000);
  expect(screen.queryByTestId('qr')).toBeNull();
  const before = api.renewQr.mock.calls.length;
  await wait(46_000);
  expect(api.renewQr.mock.calls.length).toBeGreaterThanOrEqual(before + 3);
});

test('removes the code as soon as the student leaves the area', async () => {
  vi.mocked(api.renewQr).mockResolvedValueOnce(checkIn('one')).mockRejectedValue(new ApiError('Outside', 403));
  open();
  await wait(0);
  await wait(20_500);
  expect(screen.queryByTestId('qr')).toBeNull();
  expect(screen.getByText('Outside')).toBeTruthy();
});

test('stops once the lecturer has scanned the code', async () => {
  vi.mocked(api.renewQr).mockResolvedValue(checkIn('one'));
  open();
  await wait(0);
  vi.mocked(api.getMyCheckIn).mockResolvedValue({ status: 'present', is_open: true });
  await wait(3_500);
  expect(screen.getByText('You are checked in')).toBeTruthy();
  await wait(60_000);
  expect(api.renewQr).toHaveBeenCalledTimes(1);
});
