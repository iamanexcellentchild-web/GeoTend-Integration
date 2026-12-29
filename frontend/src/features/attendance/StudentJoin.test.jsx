import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { joinSession } from '../../lib/api';
import { ApiError } from '../../lib/apiClient';
import { getCurrentPosition } from '../../lib/device';
import StudentJoin from './StudentJoin';

vi.mock('../../lib/api');
vi.mock('../../lib/device');
vi.mock('./QrScanner', () => ({ default: ({ onCode }) => <button type="button" onClick={() => onCode('SCAN22')}>camera</button> }));

const place = { latitude: 1, longitude: 2, accuracy: 3 };
beforeEach(() => {
  vi.mocked(getCurrentPosition).mockResolvedValue(place);
  vi.mocked(joinSession).mockResolvedValue({ session: { course_code: 'CPE102' }, status: 'present' });
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });

const open = (path = '/student/join') => render(<MemoryRouter initialEntries={[path]}><StudentJoin /></MemoryRouter>);
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Check in' }));

test('a typed code is sent with the location', async () => {
  open();
  fireEvent.change(screen.getByLabelText('Class code'), { target: { value: 'k8mctd' } });
  submit();
  await screen.findByText('You are checked in');
  expect(joinSession).toHaveBeenCalledWith(expect.objectContaining({ code: 'K8MCTD', ...place }));
});

test('a link from the class QR code fills in the code', async () => {
  open('/student/join?code=LINK99');
  submit();
  await screen.findByText('You are checked in');
  expect(joinSession).toHaveBeenCalledWith(expect.objectContaining({ code: 'LINK99' }));
});

test('scanning checks in without typing', async () => {
  open();
  fireEvent.click(screen.getByRole('button', { name: 'Scan QR code' }));
  fireEvent.click(await screen.findByText('camera'));
  await screen.findByText('You are checked in');
  expect(joinSession).toHaveBeenCalledWith(expect.objectContaining({ code: 'SCAN22' }));
});

test('a refusal is explained and can be tried again', async () => {
  vi.mocked(joinSession).mockRejectedValue(new ApiError('That code is not in use.', 404));
  open('/student/join?code=OLD222');
  submit();
  await screen.findByText('That code is not in use.');
  expect(screen.queryByText('You are checked in')).toBeNull();
  expect(screen.getByRole('button', { name: 'Check in' }).disabled).toBe(false);
});

test('nothing is sent without a location', async () => {
  vi.mocked(getCurrentPosition).mockRejectedValue(new Error('Location permission was denied.'));
  open('/student/join?code=LINK99');
  submit();
  await screen.findByText('Location permission was denied.');
  expect(joinSession).not.toHaveBeenCalled();
});
