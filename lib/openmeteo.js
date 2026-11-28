import { fetchJson } from './http.js';
import { parseAirQuality } from './aqi.js';

/** @typedef {import('./types.js').Location} Location */
/** @typedef {import('./types.js').AirQuality} AirQuality */

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const MAX_NAME_LENGTH = 80;

/**
 * @param {unknown} value
 * @returns {string | null}
 */
const text = (value) => (value ? String(value).slice(0, MAX_NAME_LENGTH) : null);

/**
 * Resolves a city name to coordinates (no API key needed).
 * @param {string} city
 * @param {{ fetchImpl?: typeof fetch }} [options]
 * @returns {Promise<Location | null>}
 */
export async function geocode(city, options = {}) {
  const query = new URLSearchParams({ name: city, count: '1', language: 'en', format: 'json' });
  const json = await fetchJson(`${GEOCODING_URL}?${query}`, options);
  const hit = json?.results?.[0];
  if (!Number.isFinite(hit?.latitude) || !Number.isFinite(hit?.longitude)) return null;
  return {
    name: text(hit.name) ?? city,
    region: text(hit.admin1),
    country: text(hit.country),
    latitude: hit.latitude,
    longitude: hit.longitude,
  };
}

/**
 * Fetches the current US AQI, PM2.5 and PM10 for a coordinate.
 * @param {number} latitude
 * @param {number} longitude
 * @param {{ fetchImpl?: typeof fetch }} [options]
 * @returns {Promise<AirQuality | null>}
 */
export async function fetchAirQuality(latitude, longitude, options = {}) {
  const query = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'us_aqi,pm2_5,pm10',
    timezone: 'auto',
  });
  return parseAirQuality(await fetchJson(`${AIR_QUALITY_URL}?${query}`, options));
}
