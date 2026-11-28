import { buildPrompt } from './prompt.js';
import { callGemini } from './gemini.js';
import { fallbackAdvice } from './fallback.js';
import { sanitizeAdvice } from './advice.js';
import { fetchAirQuality, geocode } from './openmeteo.js';
import { createCache } from './cache.js';
import { createLimiter } from './ratelimit.js';
import { createLogger } from './logger.js';
import { HttpError } from './errors.js';
import { validateInput } from './validate.js';
import { CACHE_TTL_MS, DEFAULT_GEMINI_MODEL, REQUEST_LIMITS } from './config.js';

/** @typedef {import('./types.js').Profile} Profile */
/** @typedef {import('./types.js').Location} Location */
/** @typedef {import('./types.js').AirQuality} AirQuality */
/** @typedef {import('./types.js').Advice} Advice */
/** @typedef {import('./types.js').Logger} Logger */
/** @typedef {import('./types.js').RateLimiter} RateLimiter */
/** @typedef {import('./types.js').PlanResponse} PlanResponse */
/** @typedef {import('node:http').IncomingMessage & { body?: unknown }} ApiRequest */
/** @typedef {import('node:http').ServerResponse} ApiResponse */

/**
 * @typedef {object} Deps
 * @property {typeof geocode} geocode
 * @property {typeof fetchAirQuality} fetchAirQuality
 * @property {typeof callGemini} callGemini
 * @property {Record<string, string | undefined>} env
 * @property {Logger} logger
 * @property {ReturnType<typeof createCache>} geoCache
 * @property {ReturnType<typeof createCache>} airCache
 * @property {RateLimiter} limiter
 */

/**
 * @param {ApiResponse} res
 * @param {number} status
 * @param {unknown} payload
 * @param {Record<string, string>} [headers]
 */
function sendJson(res, status, payload, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  res.end(JSON.stringify(payload));
}

/** @param {ApiRequest} req */
function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const first = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '';
  return first || req.socket?.remoteAddress || 'unknown';
}

/**
 * Rejects requests that are not allowed before any work is done.
 * @param {ApiRequest} req
 * @param {RateLimiter} limiter
 */
function assertRequestAllowed(req, limiter) {
  if (req.method !== 'POST') throw new HttpError(405, 'Use POST.', { Allow: 'POST' });

  const rate = limiter(clientIp(req));
  if (!rate.allowed) {
    throw new HttpError(429, 'Too many requests. Try again shortly.', {
      'Retry-After': String(rate.retryAfter),
    });
  }

  const contentType = String(req.headers['content-type'] ?? '').toLowerCase();
  if (!contentType.startsWith('application/json')) {
    throw new HttpError(415, 'Content-Type must be application/json.');
  }
  if (Number(req.headers['content-length'] ?? 0) > REQUEST_LIMITS.maxBodyBytes) {
    throw new HttpError(413, 'Request too large.');
  }
}

/** @param {ApiRequest} req */
function parseBody(req) {
  const { body } = req;
  if (typeof body !== 'string') return body ?? null;
  try {
    return JSON.parse(body);
  } catch {
    throw new HttpError(400, 'Invalid JSON.');
  }
}

/**
 * @param {ApiRequest} req
 * @returns {Profile}
 */
function parseProfile(req) {
  const parsed = validateInput(parseBody(req));
  if (!parsed.ok) throw new HttpError(400, parsed.error);
  return parsed.value;
}

/**
 * Runs an upstream lookup and turns any failure into a safe 502.
 * @template T
 * @param {() => Promise<T>} lookup
 * @param {Logger} logger
 * @returns {Promise<T>}
 */
async function guardUpstream(lookup, logger) {
  try {
    return await lookup();
  } catch (error) {
    logger.error('upstream_failed', error);
    throw new HttpError(502, 'Could not reach the air quality service. Try again in a minute.');
  }
}

/**
 * @param {string} city
 * @param {Deps} deps
 * @returns {Promise<Location>}
 */
async function lookupLocation(city, deps) {
  const location = await guardUpstream(
    () => deps.geoCache.getOrLoad(city.toLowerCase(), () => deps.geocode(city)),
    deps.logger,
  );
  if (!location) {
    throw new HttpError(404, 'City not found. Check the spelling or try a nearby larger city.');
  }
  return location;
}

/**
 * @param {Location} location
 * @param {Deps} deps
 * @returns {Promise<AirQuality>}
 */
async function lookupAir(location, deps) {
  const key = `${location.latitude.toFixed(2)},${location.longitude.toFixed(2)}`;
  const air = await guardUpstream(
    () => deps.airCache.getOrLoad(key, () => deps.fetchAirQuality(location.latitude, location.longitude)),
    deps.logger,
  );
  if (!air) throw new HttpError(502, 'Air quality data is unavailable for this location right now.');
  return air;
}

/**
 * Asks the AI first and falls back to rule-based advice if that fails for any reason.
 * @param {Profile} profile
 * @param {Location} location
 * @param {AirQuality} air
 * @param {Deps} deps
 * @returns {Promise<{ advice: Advice, source: 'ai' | 'fallback' }>}
 */
async function generateAdvice(profile, location, air, deps) {
  try {
    const raw = await deps.callGemini(buildPrompt(profile, location, air), {
      apiKey: deps.env.GEMINI_API_KEY,
      model: deps.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
    });
    const advice = sanitizeAdvice(raw);
    if (advice) return { advice, source: 'ai' };
    deps.logger.warn('ai_invalid_shape', 'Model output did not match the expected shape');
  } catch (error) {
    deps.logger.error('ai_failed', error);
  }
  return { advice: fallbackAdvice(profile, air), source: 'fallback' };
}

/**
 * @param {{ location: Location, air: AirQuality, advice: Advice, source: 'ai' | 'fallback' }} result
 * @returns {PlanResponse}
 */
function toResponse(result) {
  const { location, air, advice, source } = result;
  return {
    source,
    location: { name: location.name, region: location.region, country: location.country },
    air: {
      aqi: air.aqi,
      category: air.category.label,
      level: air.category.level,
      pm25: air.pm25,
      pm10: air.pm10,
      time: air.time,
    },
    advice,
  };
}

/** @returns {Deps} */
function defaultDeps() {
  return {
    geocode,
    fetchAirQuality,
    callGemini,
    env: process.env,
    logger: createLogger(),
    geoCache: createCache({ ttlMs: CACHE_TTL_MS.geocode }),
    airCache: createCache({ ttlMs: CACHE_TTL_MS.airQuality }),
    limiter: createLimiter({
      windowMs: REQUEST_LIMITS.rateWindowMs,
      max: REQUEST_LIMITS.maxRequestsPerWindow,
    }),
  };
}

/**
 * Builds the request handler. Every dependency can be replaced, which keeps it testable.
 * @param {Partial<Deps>} [overrides]
 */
export function createHandler(overrides = {}) {
  const deps = { ...defaultDeps(), ...overrides };

  /**
   * @param {ApiRequest} req
   * @param {ApiResponse} res
   */
  return async function handler(req, res) {
    try {
      assertRequestAllowed(req, deps.limiter);
      const profile = parseProfile(req);
      const location = await lookupLocation(profile.city, deps);
      const air = await lookupAir(location, deps);
      const { advice, source } = await generateAdvice(profile, location, air, deps);
      sendJson(res, 200, toResponse({ location, air, advice, source }));
    } catch (error) {
      if (error instanceof HttpError) {
        sendJson(res, error.status, { error: error.message }, error.headers);
        return;
      }
      deps.logger.error('unhandled_error', error);
      sendJson(res, 500, { error: 'Something went wrong. Try again.' });
    }
  };
}
