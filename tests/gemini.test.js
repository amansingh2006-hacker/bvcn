import test from 'node:test';
import assert from 'node:assert/strict';
import { callGemini } from '../lib/gemini.js';

const prompt = { system: 'sys', user: 'usr' };
const reply = (text) => async () => ({
  ok: true,
  json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }),
});

test('sends the key in a header, not the URL, and parses the JSON reply', async () => {
  let call;
  const result = await callGemini(prompt, {
    apiKey: 'secret-key',
    model: 'test-model',
    fetchImpl: async (url, init) => {
      call = { url, init };
      return reply('{"ok":true}')();
    },
  });
  assert.deepEqual(result, { ok: true });
  assert.ok(call.url.includes('test-model:generateContent'));
  assert.ok(!call.url.includes('secret-key'));
  assert.equal(call.init.headers['x-goog-api-key'], 'secret-key');
  const body = JSON.parse(call.init.body);
  assert.equal(body.systemInstruction.parts[0].text, 'sys');
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
});

test('strips markdown code fences around JSON', async () => {
  const result = await callGemini(prompt, { apiKey: 'k', fetchImpl: reply('```json\n{"a":1}\n```') });
  assert.deepEqual(result, { a: 1 });
});

test('throws without an API key', async () => {
  await assert.rejects(callGemini(prompt, {}), /GEMINI_API_KEY/);
});

test('throws when the reply has no text', async () => {
  const empty = async () => ({ ok: true, json: async () => ({ candidates: [] }) });
  await assert.rejects(callGemini(prompt, { apiKey: 'k', fetchImpl: empty }), /no text/);
});

test('throws on invalid JSON and on HTTP errors', async () => {
  await assert.rejects(callGemini(prompt, { apiKey: 'k', fetchImpl: reply('not json') }));
  await assert.rejects(
    callGemini(prompt, { apiKey: 'k', fetchImpl: async () => ({ ok: false, status: 429 }) }),
    /429/,
  );
});
