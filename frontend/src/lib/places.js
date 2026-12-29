/** Turns a Google Maps link, coordinates or a typed address into a location. */
import { expandMapLink } from './api';

const NUMBER = '(-?\\d{1,3}\\.\\d+)';
const PAIR = `${NUMBER}\\s*,\\s*${NUMBER}`;

function toPlace(match) {
  const [latitude, longitude] = [Number(match?.[1]), Number(match?.[2])];
  return match && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

/** Coordinates written in the text itself, if there are any. */
export function readCoordinates(text) {
  let plain = text.trim();
  try {
    plain = decodeURIComponent(plain.replaceAll('+', ' '));
  } catch {
    // Not an encoded link; use it as it is.
  }
  const pins = [...plain.matchAll(new RegExp(`!3d${NUMBER}!4d${NUMBER}`, 'g'))];
  return toPlace(pins.at(-1)) // the place itself
    ?? toPlace(plain.match(new RegExp(`[?&](?:q|query|ll|destination)=(?:loc:)?\\s*${PAIR}`)))
    ?? toPlace(plain.match(new RegExp(`/(?:search|place|dir)/(?:[^@]*/)?${PAIR}`)))
    ?? toPlace(plain.match(new RegExp(`@${PAIR}`))) // the middle of the map
    ?? toPlace(plain.match(new RegExp(`^\\(?${PAIR}\\)?$`)));
}

/** The place name inside a Google Maps link that has no coordinates. */
function readName(link) {
  const url = new URL(link);
  const name = url.pathname.match(/\/maps\/(?:place|search)\/([^/@]+)/)?.[1];
  return name ? decodeURIComponent(name.replaceAll('+', ' ')) : url.searchParams.get('q') ?? url.searchParams.get('query');
}

async function searchAddress(address) {
  const query = new URLSearchParams({ q: address, format: 'jsonv2', limit: 1, countrycodes: 'ng', viewbox: '3.3,6.6,3.5,6.4' });
  let results;
  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?${query}`, { referrerPolicy: 'strict-origin-when-cross-origin' });
    results = await response.json();
  } catch {
    throw new Error('The address search is not available. Tap the map instead.');
  }
  if (!results.length) throw new Error('That address was not found. Paste the Google Maps link, or tap the map.');
  return { latitude: Number(results[0].lat), longitude: Number(results[0].lon) };
}

export async function findPlace(text) {
  const found = readCoordinates(text);
  if (found) return found;
  // Text shared from the Google Maps app can have the name before the link.
  const link = text.match(/https?:\/\/\S+/)?.[0];
  if (!link) return searchAddress(text.trim());
  const { url } = await expandMapLink(link);
  const place = readCoordinates(url);
  if (place) return place;
  const name = readName(url);
  if (!name) throw new Error('That link does not show one place. Open the place in Google Maps and share it from there.');
  return searchAddress(name);
}
