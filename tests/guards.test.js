import test from 'node:test';
import assert from 'node:assert/strict';
import { isRecord } from '../lib/guards.js';

test('isRecord accepts only plain objects', () => {
  assert.equal(isRecord({}), true);
  for (const value of [null, undefined, [], 'text', 5, true]) {
    assert.equal(isRecord(value), false);
  }
});
