import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, requestAdvice } from '../public/js/api.js';

test('requestAdvice posts JSON and returns the body', async () => {
  let call;
  const data = await requestAdvice({ city: 'Kanpur' }, async (url, init) => {
    call = { url, init };
    return { ok: true, json: async () => ({ source: 'ai' }) };
  });
  assert.deepEqual(data, { source: 'ai' });
  assert.equal(call.url, '/api/advice');
  assert.equal(call.init.method, 'POST');
  assert.equal(JSON.parse(call.init.body).city, 'Kanpur');
});

test('requestAdvice surfaces the server error message', async () => {
  const failing = async () => ({ ok: false, json: async () => ({ error: 'City not found.' }) });
  await assert.rejects(requestAdvice({}, failing), (error) => error instanceof ApiError && error.message === 'City not found.');
});

test('requestAdvice uses a default message when the body is not JSON', async () => {
  const failing = async () => ({
    ok: false,
    json: async () => {
      throw new Error('not json');
    },
  });
  await assert.rejects(requestAdvice({}, failing), /Something went wrong/);
});

test('readProfile reads the form into the request payload', async () => {
  const { readProfile } = await import('../public/js/api.js');
  const fields = { city: ' Kanpur ', household: ['children', 'elderly'], commute: 'car', cooking: 'lpg', heating: 'none', purifier: 'on' };
  globalThis.FormData = class {
    get(name) {
      const value = fields[name];
      return Array.isArray(value) ? value[0] : (value ?? null);
    }
    getAll(name) {
      return fields[name] ?? [];
    }
    has(name) {
      return name in fields;
    }
  };
  assert.deepEqual(readProfile({}), {
    city: 'Kanpur',
    household: ['children', 'elderly'],
    commute: 'car',
    cooking: 'lpg',
    heating: 'none',
    purifier: true,
    ac: false,
  });
  delete globalThis.FormData;
});
