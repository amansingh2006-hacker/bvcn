import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../lib/handler.js';
import { createCache } from '../lib/cache.js';
import { createLimiter } from '../lib/ratelimit.js';
import { categorize } from '../lib/aqi.js';
import { callGemini } from '../lib/gemini.js';

const goodBody = {
  city: 'Kanpur',
  household: ['children'],
  commute: 'car',
  cooking: 'lpg',
  heating: 'none',
  purifier: false,
  ac: false,
};
const item = { title: 't', detail: 'd', impact: 'i' };
const aiAdvice = { summary: 's', routines: [item], indoor: [item], alternatives: [item] };
const silentLogger = { error() {}, warn() {} };

function makeRes() {
  const res = { statusCode: 0, headers: {}, body: '' };
  res.setHeader = (name, value) => {
    res.headers[name.toLowerCase()] = value;
  };
  res.end = (body) => {
    res.body = body;
  };
  return res;
}

const makeReq = (overrides = {}) => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: goodBody,
  socket: { remoteAddress: '1.2.3.4' },
  ...overrides,
});

const makeDeps = (overrides = {}) => ({
  geocode: async () => ({ name: 'Kanpur', region: 'Uttar Pradesh', country: 'India', latitude: 26.46, longitude: 80.33 }),
  fetchAirQuality: async () => ({ aqi: 230, pm25: 140, pm10: 220, time: null, category: categorize(230) }),
  callGemini: async () => aiAdvice,
  env: { GEMINI_API_KEY: 'k' },
  logger: silentLogger,
  geoCache: createCache({ ttlMs: 1000 }),
  airCache: createCache({ ttlMs: 1000 }),
  limiter: createLimiter({ windowMs: 1000, max: 100 }),
  ...overrides,
});

async function call(deps, req = makeReq()) {
  const res = makeRes();
  await createHandler(deps)(req, res);
  return { status: res.statusCode, json: JSON.parse(res.body), headers: res.headers };
}

test('returns AI advice on success', async () => {
  const result = await call(makeDeps());
  assert.equal(result.status, 200);
  assert.equal(result.json.source, 'ai');
  assert.equal(result.json.air.category, 'Very unhealthy');
  assert.equal(result.headers['cache-control'], 'no-store');
});

test('falls back when the AI call throws', async () => {
  const result = await call(makeDeps({ callGemini: async () => { throw new Error('boom'); } }));
  assert.equal(result.status, 200);
  assert.equal(result.json.source, 'fallback');
  assert.ok(result.json.advice.routines.length > 0);
});

test('falls back when the AI returns an invalid shape', async () => {
  const result = await call(makeDeps({ callGemini: async () => ({ nope: true }) }));
  assert.equal(result.json.source, 'fallback');
});

test('falls back when no API key is configured', async () => {
  const result = await call(makeDeps({ callGemini, env: {} }));
  assert.equal(result.json.source, 'fallback');
});

test('logs AI failures without exposing them to the user', async () => {
  const logged = [];
  const logger = { error: (event, detail) => logged.push([event, detail.message]), warn() {} };
  const result = await call(makeDeps({ logger, callGemini: async () => { throw new Error('secret-internal'); } }));
  assert.deepEqual(logged, [['ai_failed', 'secret-internal']]);
  assert.ok(!JSON.stringify(result.json).includes('secret-internal'));
});

test('rejects non-POST methods', async () => {
  const result = await call(makeDeps(), makeReq({ method: 'GET' }));
  assert.equal(result.status, 405);
  assert.equal(result.headers.allow, 'POST');
});

test('rejects wrong content type, oversized bodies and bad JSON', async () => {
  const wrongType = makeReq({ headers: { 'content-type': 'text/plain' } });
  const tooLarge = makeReq({ headers: { 'content-type': 'application/json', 'content-length': '99999' } });
  assert.equal((await call(makeDeps(), wrongType)).status, 415);
  assert.equal((await call(makeDeps(), tooLarge)).status, 413);
  assert.equal((await call(makeDeps(), makeReq({ body: '{oops' }))).status, 400);
});

test('accepts a JSON string body', async () => {
  const result = await call(makeDeps(), makeReq({ body: JSON.stringify(goodBody) }));
  assert.equal(result.status, 200);
});

test('rejects invalid input with 400', async () => {
  const result = await call(makeDeps(), makeReq({ body: { ...goodBody, city: '<script>' } }));
  assert.equal(result.status, 400);
});

test('returns 404 for unknown cities', async () => {
  assert.equal((await call(makeDeps({ geocode: async () => null }))).status, 404);
});

test('returns 502 when upstream air data is missing or fails', async () => {
  assert.equal((await call(makeDeps({ fetchAirQuality: async () => null }))).status, 502);
  assert.equal((await call(makeDeps({ fetchAirQuality: async () => { throw new Error('x'); } }))).status, 502);
  assert.equal((await call(makeDeps({ geocode: async () => { throw new Error('x'); } }))).status, 502);
});

test('returns a generic 500 for unexpected errors', async () => {
  const brokenLimiter = () => { throw new Error('unexpected-detail'); };
  const result = await call(makeDeps({ limiter: brokenLimiter }));
  assert.equal(result.status, 500);
  assert.ok(!JSON.stringify(result.json).includes('unexpected-detail'));
});

test('rate limits repeat callers', async () => {
  const deps = makeDeps({ limiter: createLimiter({ windowMs: 60000, max: 1 }) });
  assert.equal((await call(deps)).status, 200);
  const result = await call(deps);
  assert.equal(result.status, 429);
  assert.ok(result.headers['retry-after']);
});

test('uses x-forwarded-for to rate limit per client', async () => {
  const deps = makeDeps({ limiter: createLimiter({ windowMs: 60000, max: 1 }) });
  const from = (ip) => makeReq({ headers: { 'content-type': 'application/json', 'x-forwarded-for': `${ip}, 10.0.0.1` } });
  assert.equal((await call(deps, from('5.5.5.5'))).status, 200);
  assert.equal((await call(deps, from('6.6.6.6'))).status, 200);
  assert.equal((await call(deps, from('5.5.5.5'))).status, 429);
});

test('caches geocoding and air lookups', async () => {
  let geocodeCalls = 0;
  let airCalls = 0;
  const deps = makeDeps({
    geocode: async () => {
      geocodeCalls += 1;
      return { name: 'K', region: null, country: null, latitude: 1, longitude: 2 };
    },
    fetchAirQuality: async () => {
      airCalls += 1;
      return { aqi: 10, pm25: 1, pm10: 2, time: null, category: categorize(10) };
    },
  });
  await call(deps);
  await call(deps);
  assert.equal(geocodeCalls, 1);
  assert.equal(airCalls, 1);
});

test('passes a configured model name to the AI client', async () => {
  let received;
  const callGeminiSpy = async (_prompt, options) => {
    received = options;
    return aiAdvice;
  };
  await call(makeDeps({ callGemini: callGeminiSpy, env: { GEMINI_API_KEY: 'k', GEMINI_MODEL: 'custom-model' } }));
  assert.equal(received.model, 'custom-model');
  assert.equal(received.apiKey, 'k');
});

test('uses the default model when none is configured', async () => {
  let received;
  const callGeminiSpy = async (_prompt, options) => {
    received = options;
    return aiAdvice;
  };
  await call(makeDeps({ callGemini: callGeminiSpy }));
  assert.equal(received.model, 'gemini-2.5-flash');
});

test('a request with no body or no socket is rejected cleanly', async () => {
  const noBody = makeReq({ body: undefined, socket: undefined });
  const result = await call(makeDeps(), noBody);
  assert.equal(result.status, 400);
});

test('ignores a malformed model response and logs a warning', async () => {
  const warnings = [];
  const logger = { error() {}, warn: (event) => warnings.push(event) };
  const result = await call(makeDeps({ logger, callGemini: async () => ({ summary: 'only a summary' }) }));
  assert.equal(result.json.source, 'fallback');
  assert.deepEqual(warnings, ['ai_invalid_shape']);
});

test('the default export of api/advice.js is a request handler', async () => {
  const { default: handler } = await import('../api/advice.js');
  assert.equal(typeof handler, 'function');
  assert.equal(handler.length, 2);
});
