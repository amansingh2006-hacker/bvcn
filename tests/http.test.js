import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchJson } from '../lib/http.js';
import { createLogger } from '../lib/logger.js';
import { HttpError } from '../lib/errors.js';

test('fetchJson returns parsed JSON', async () => {
  const data = await fetchJson('https://example.com/x', {
    fetchImpl: async () => ({ ok: true, json: async () => ({ a: 1 }) }),
  });
  assert.deepEqual(data, { a: 1 });
});

test('fetchJson throws on non-2xx without leaking the full URL', async () => {
  await assert.rejects(
    fetchJson('https://example.com/secret?token=abc', { fetchImpl: async () => ({ ok: false, status: 503 }) }),
    (error) => error.message === 'example.com responded 503',
  );
});

test('fetchJson aborts after the timeout', async () => {
  const hang = (_url, { signal }) =>
    new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error('aborted')));
    });
  await assert.rejects(fetchJson('https://example.com', { fetchImpl: hang, timeoutMs: 10 }), /aborted/);
});

test('logger writes one JSON line with only the event and message', () => {
  const lines = [];
  const logger = createLogger({ error: (line) => lines.push(line), warn: (line) => lines.push(line) });
  logger.error('ai_failed', new Error('boom'));
  logger.warn('note', 'text');
  assert.deepEqual(JSON.parse(lines[0]), { level: 'error', event: 'ai_failed', message: 'boom' });
  assert.deepEqual(JSON.parse(lines[1]), { level: 'warn', event: 'note', message: 'text' });
});

test('HttpError carries status and headers', () => {
  const error = new HttpError(429, 'slow down', { 'Retry-After': '5' });
  assert.equal(error.status, 429);
  assert.equal(error.headers['Retry-After'], '5');
  assert.ok(error instanceof Error);
});
