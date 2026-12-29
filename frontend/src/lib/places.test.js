import { afterEach, expect, test, vi } from 'vitest';
import { expandMapLink } from './api';
import { findPlace, readCoordinates } from './places';

vi.mock('./api');
afterEach(() => vi.resetAllMocks());
const spot = { latitude: 6.5158, longitude: 3.3898 };

test.each([
  ['6.5158, 3.3898'],
  ['(6.5158,3.3898)'],
  ['https://www.google.com/maps?q=6.5158,3.3898'],
  ['https://www.google.com/maps/search/?api=1&query=6.5158%2C3.3898'],
  ['https://www.google.com/maps/search/6.5158,+3.3898?entry=tts'],
  ['https://www.google.com/maps/@6.5158,3.3898,17z'],
  // The pin wins over the middle of the map.
  ['https://www.google.com/maps/place/Hall/@6.6,3.4,17z/data=!3m1!4b1!4m6!3m5!1s0x1:0x2!8m2!3d6.5158!4d3.3898!16s'],
])('reads %s', (text) => expect(readCoordinates(text)).toEqual(spot));

test.each(['Faculty of Engineering', '96.5, 3.3', 'CPE 102'])('finds no coordinates in %s', (text) => expect(readCoordinates(text)).toBeNull());

test('opens a short link shared with a name in front', async () => {
  vi.mocked(expandMapLink).mockResolvedValue({ url: 'https://www.google.com/maps/@6.5158,3.3898,17z' });
  expect(await findPlace('Main Auditorium https://maps.app.goo.gl/abc')).toEqual(spot);
  expect(expandMapLink).toHaveBeenCalledWith('https://maps.app.goo.gl/abc');
});

test('looks up an address, and a link that only has a name', async () => {
  const fetch = vi.fn(async () => new Response(JSON.stringify([{ lat: '6.5158', lon: '3.3898' }])));
  vi.stubGlobal('fetch', fetch);
  expect(await findPlace('University Road, Akoka')).toEqual(spot);
  vi.mocked(expandMapLink).mockResolvedValue({ url: 'https://www.google.com/maps/place/Jaja+Hall/data=x' });
  expect(await findPlace('https://maps.app.goo.gl/abc')).toEqual(spot);
  expect(new URL(fetch.mock.calls[1][0]).searchParams.get('q')).toBe('Jaja Hall');
});

test('says when nothing was found', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')));
  await expect(findPlace('nowhere')).rejects.toThrow('not found');
});
