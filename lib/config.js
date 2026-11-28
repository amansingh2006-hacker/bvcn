/** Central place for tunable values, so nothing is a magic number elsewhere. */

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export const REQUEST_LIMITS = Object.freeze({
  maxBodyBytes: 4096,
  maxRequestsPerWindow: 10,
  rateWindowMs: 60 * 1000,
});

export const CACHE_TTL_MS = Object.freeze({
  geocode: 24 * 60 * 60 * 1000,
  airQuality: 10 * 60 * 1000,
});

export const TIMEOUT_MS = Object.freeze({
  upstream: 5000,
  ai: 12000,
});

export const AI_GENERATION = Object.freeze({
  temperature: 0.4,
  maxOutputTokens: 2048,
});

export const ADVICE_LIMITS = Object.freeze({
  summary: 320,
  title: 80,
  detail: 260,
  impact: 260,
  itemsPerGroup: 5,
});

/** AQI levels at or above these values change the tone of the advice. */
export const AQI_LEVEL = Object.freeze({
  sensitive: 2,
  unhealthy: 3,
});
