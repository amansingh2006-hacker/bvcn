import test from 'node:test';
import assert from 'node:assert/strict';
import { categorize, parseAirQuality } from '../lib/aqi.js';

test('categorize covers every boundary', () => {
  assert.equal(categorize(0).key, 'good');
  assert.equal(categorize(50).key, 'good');
  assert.equal(categorize(51).key, 'moderate');
  assert.equal(categorize(150).key, 'sensitive');
  assert.equal(categorize(151).key, 'unhealthy');
  assert.equal(categorize(300).key, 'very_unhealthy');
  assert.equal(categorize(301).key, 'hazardous');
  assert.equal(categorize(999).level, 5);
});

test('categorize treats invalid input as good', () => {
  assert.equal(categorize(Number.NaN).key, 'good');
  assert.equal(categorize(-5).key, 'good');
});

test('parseAirQuality rounds values and adds a category', () => {
  const air = parseAirQuality({
    current: { us_aqi: 212.4, pm2_5: 130.26, pm10: 'not a number', time: '2026-11-20T10:00' },
  });
  assert.equal(air.aqi, 212);
  assert.equal(air.pm25, 130.3);
  assert.equal(air.pm10, null);
  assert.equal(air.category.key, 'very_unhealthy');
});

test('parseAirQuality returns null for unusable data', () => {
  assert.equal(parseAirQuality(null), null);
  assert.equal(parseAirQuality({ current: {} }), null);
});

test('parseAirQuality keeps a valid time string and drops a non-string one', () => {
  assert.equal(parseAirQuality({ current: { us_aqi: 10, time: '2026-11-28T10:00' } }).time, '2026-11-28T10:00');
  assert.equal(parseAirQuality({ current: { us_aqi: 10, time: 5 } }).time, null);
});
