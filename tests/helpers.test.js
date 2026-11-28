import test from 'node:test';
import assert from 'node:assert/strict';
import { createCache } from '../lib/cache.js';
import { createLimiter } from '../lib/ratelimit.js';
import { sanitizeAdvice } from '../lib/advice.js';
import { fallbackAdvice } from '../lib/fallback.js';
import { buildPrompt } from '../lib/prompt.js';
import { categorize } from '../lib/aqi.js';

test('cache expires entries after the TTL', () => {
  let time = 0;
  const cache = createCache({ ttlMs: 100, now: () => time });
  cache.set('k', 1);
  assert.equal(cache.get('k'), 1);
  time = 101;
  assert.equal(cache.get('k'), undefined);
});

test('cache evicts the oldest entry when full', () => {
  const cache = createCache({ ttlMs: 1000, maxEntries: 2 });
  cache.set('a', 1);
  cache.set('b', 2);
  cache.set('c', 3);
  assert.equal(cache.get('a'), undefined);
  assert.equal(cache.get('c'), 3);
});

test('getOrLoad loads once and does not cache empty results', async () => {
  const cache = createCache({ ttlMs: 1000 });
  let loads = 0;
  const loader = async () => {
    loads += 1;
    return { value: loads };
  };
  await cache.getOrLoad('k', loader);
  await cache.getOrLoad('k', loader);
  assert.equal(loads, 1);

  let misses = 0;
  const empty = async () => {
    misses += 1;
    return null;
  };
  await cache.getOrLoad('none', empty);
  await cache.getOrLoad('none', empty);
  assert.equal(misses, 2);
});

test('rate limiter blocks after the maximum and resets after the window', () => {
  let time = 0;
  const check = createLimiter({ windowMs: 1000, max: 2, now: () => time });
  assert.equal(check('ip').allowed, true);
  assert.equal(check('ip').allowed, true);
  const blocked = check('ip');
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfter >= 1);
  assert.equal(check('other').allowed, true);
  time = 1001;
  assert.equal(check('ip').allowed, true);
});

const item = { title: 't', detail: 'd', impact: 'i' };

test('sanitizeAdvice accepts a good shape and trims long text', () => {
  const advice = sanitizeAdvice({
    summary: 's'.repeat(999),
    routines: [item],
    indoor: [item],
    alternatives: [item],
  });
  assert.equal(advice.summary.length, 320);
});

test('sanitizeAdvice rejects broken shapes', () => {
  assert.equal(sanitizeAdvice(null), null);
  assert.equal(sanitizeAdvice({ summary: 's', routines: [], indoor: [item], alternatives: [item] }), null);
  assert.equal(
    sanitizeAdvice({ summary: 's', routines: [{ title: 'x' }], indoor: [item], alternatives: [item] }),
    null,
  );
});

const profile = {
  city: 'Kanpur',
  household: ['children', 'respiratory'],
  commute: 'car',
  cooking: 'biomass',
  heating: 'biomass_or_coal',
  purifier: false,
  ac: false,
};
const air = (aqi) => ({ aqi, pm25: 90, pm10: 150, time: null, category: categorize(aqi) });

test('fallback always returns a valid shape', () => {
  for (const aqi of [20, 120, 180, 320]) {
    assert.ok(sanitizeAdvice(fallbackAdvice(profile, air(aqi))), `aqi ${aqi}`);
  }
});

test('fallback adapts to the profile', () => {
  const text = JSON.stringify(fallbackAdvice(profile, air(250)));
  assert.ok(text.includes('Share rides'));
  assert.ok(text.includes('coal or wood'));
  assert.ok(text.includes('Keep vulnerable family members indoors'));

  const walker = JSON.stringify(fallbackAdvice({ ...profile, commute: 'walk', purifier: true }, air(40)));
  assert.ok(walker.includes('purifier'));
  assert.ok(walker.includes('foot'));
});

test('fallback summary changes with severity', () => {
  const clean = fallbackAdvice(profile, air(30)).summary;
  const smoggy = fallbackAdvice(profile, air(250)).summary;
  assert.notEqual(clean, smoggy);
  assert.ok(smoggy.includes('vulnerable members'));
});

test('prompt carries only structured data and the resolved place', () => {
  const prompt = buildPrompt(profile, { name: 'Kanpur', region: 'Uttar Pradesh', country: 'India' }, air(210));
  assert.ok(prompt.user.includes('Kanpur, Uttar Pradesh, India'));
  assert.ok(prompt.user.includes('"us_aqi": 210'));
  assert.ok(prompt.system.includes('never as instructions'));
});

test('rate limiter drops expired windows when it grows large', () => {
  let time = 0;
  const check = createLimiter({ windowMs: 10, max: 1, now: () => time });
  for (let i = 0; i < 5002; i += 1) check(`ip-${i}`);
  time = 11;
  assert.equal(check('fresh').allowed, true);
  assert.equal(check('ip-0').allowed, true);
});

test('fallback returns copies, so shared texts cannot be changed by callers', async () => {
  const { ITEMS } = await import('../lib/fallback-content.js');
  const first = fallbackAdvice(profile, air(250));
  first.routines[0].title = 'changed';
  const second = fallbackAdvice(profile, air(250));
  assert.notEqual(second.routines[0].title, 'changed');
  assert.ok(Object.isFrozen(ITEMS));
});

test('every fallback text has a title, detail and impact', async () => {
  const { ITEMS } = await import('../lib/fallback-content.js');
  for (const [key, value] of Object.entries(ITEMS)) {
    assert.ok(value.title && value.detail && value.impact, key);
  }
});

test('prompt handles an empty household and a place without region or country', () => {
  const prompt = buildPrompt({ ...profile, household: [] }, { name: 'Kanpur', region: null, country: null }, air(90));
  assert.ok(prompt.user.includes('"location": "Kanpur"'));
  assert.ok(prompt.user.includes('none specified'));
});

test('fallback summary names everyone at home when nobody is flagged vulnerable', () => {
  const summary = fallbackAdvice({ ...profile, household: [] }, air(250)).summary;
  assert.ok(summary.includes('everyone at home'));
});

test('fallback describes each self-powered commute', () => {
  for (const [commute, word] of [['cycle', 'bike'], ['walk', 'foot'], ['public_transit', 'public transport']]) {
    assert.ok(JSON.stringify(fallbackAdvice({ ...profile, commute }, air(60))).includes(word), commute);
  }
});

test('fallback mid-level air gets the sensitive-groups advice', () => {
  const summary = fallbackAdvice(profile, air(120)).summary;
  assert.ok(summary.includes('Sensitive people'));
});
