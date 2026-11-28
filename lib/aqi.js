/** @typedef {import('./types.js').AqiCategory} AqiCategory */
/** @typedef {import('./types.js').AirQuality} AirQuality */

/** US AQI bands, ordered from cleanest to worst. */
export const CATEGORIES = Object.freeze([
  { level: 0, max: 50, key: 'good', label: 'Good' },
  { level: 1, max: 100, key: 'moderate', label: 'Moderate' },
  { level: 2, max: 150, key: 'sensitive', label: 'Unhealthy for sensitive groups' },
  { level: 3, max: 200, key: 'unhealthy', label: 'Unhealthy' },
  { level: 4, max: 300, key: 'very_unhealthy', label: 'Very unhealthy' },
  { level: 5, max: Infinity, key: 'hazardous', label: 'Hazardous' },
]);

/**
 * Maps a US AQI value to its category. Invalid or negative values count as 0.
 * @param {number} aqi
 * @returns {AqiCategory}
 */
export function categorize(aqi) {
  const value = Number.isFinite(aqi) ? Math.max(0, aqi) : 0;
  return CATEGORIES.find((category) => value <= category.max) ?? CATEGORIES[CATEGORIES.length - 1];
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
const roundToTenth = (value) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.round(value * 10) / 10 : null;

/**
 * Normalises an Open-Meteo air quality response.
 * @param {any} json
 * @returns {AirQuality | null} null when the response has no usable AQI
 */
export function parseAirQuality(json) {
  const current = json?.current;
  if (!Number.isFinite(current?.us_aqi)) return null;
  const aqi = Math.round(current.us_aqi);
  return {
    aqi,
    pm25: roundToTenth(current.pm2_5),
    pm10: roundToTenth(current.pm10),
    time: typeof current.time === 'string' ? current.time : null,
    category: categorize(aqi),
  };
}
