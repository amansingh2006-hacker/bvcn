import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchAirQuality, geocode } from '../lib/openmeteo.js';

const respondWith = (data) => async () => ({ ok: true, json: async () => data });

test('geocode returns the first hit', async () => {
  const hit = await geocode('Kanpur', {
    fetchImpl: respondWith({
      results: [{ name: 'Kanpur', admin1: 'Uttar Pradesh', country: 'India', latitude: 26.46, longitude: 80.33 }],
    }),
  });
  assert.equal(hit.region, 'Uttar Pradesh');
  assert.equal(hit.latitude, 26.46);
});

test('geocode returns null when nothing is found', async () => {
  assert.equal(await geocode('Nowhereville', { fetchImpl: respondWith({}) }), null);
});

test('geocode URL-encodes the city', async () => {
  let requested = '';
  await geocode('a b&c', {
    fetchImpl: async (url) => {
      requested = url;
      return { ok: true, json: async () => ({}) };
    },
  });
  assert.ok(requested.includes('name=a+b%26c'));
});

test('fetchAirQuality parses the response and sends coordinates', async () => {
  let requested = '';
  const air = await fetchAirQuality(26.46, 80.33, {
    fetchImpl: async (url) => {
      requested = url;
      return { ok: true, json: async () => ({ current: { us_aqi: 180, pm2_5: 90, pm10: 120 } }) };
    },
  });
  assert.equal(air.category.key, 'unhealthy');
  assert.ok(requested.includes('latitude=26.46') && requested.includes('longitude=80.33'));
});

test('upstream errors are thrown', async () => {
  await assert.rejects(fetchAirQuality(1, 2, { fetchImpl: async () => ({ ok: false, status: 500 }) }), /responded 500/);
});

test('geocode falls back to the searched name and leaves missing fields null', async () => {
  const hit = await geocode('Kanpur', { fetchImpl: respondWith({ results: [{ latitude: 1, longitude: 2 }] }) });
  assert.equal(hit.name, 'Kanpur');
  assert.equal(hit.region, null);
  assert.equal(hit.country, null);
});

test('geocode rejects results without coordinates', async () => {
  assert.equal(await geocode('X', { fetchImpl: respondWith({ results: [{ name: 'X' }] }) }), null);
});

test('fetchAirQuality returns null when the AQI is missing', async () => {
  assert.equal(await fetchAirQuality(1, 2, { fetchImpl: respondWith({ current: { pm10: 5 } }) }), null);
});
