import { AI_GENERATION, DEFAULT_GEMINI_MODEL, TIMEOUT_MS } from './config.js';
import { fetchJson } from './http.js';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const CODE_FENCE = /^```(?:json)?\s*|\s*```$/g;

/**
 * @param {any} response
 * @returns {unknown}
 */
const extractText = (response) => response?.candidates?.[0]?.content?.parts?.[0]?.text;

/**
 * Asks Gemini for a JSON answer and returns it parsed. Throws on any failure.
 * The API key travels in a header, never in the URL.
 *
 * @param {{ system: string, user: string }} prompt
 * @param {{ apiKey?: string, model?: string, fetchImpl?: typeof fetch, timeoutMs?: number }} options
 * @returns {Promise<unknown>}
 */
export async function callGemini(prompt, options) {
  const { apiKey, model = DEFAULT_GEMINI_MODEL, fetchImpl, timeoutMs = TIMEOUT_MS.ai } = options;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not configured');

  const response = await fetchJson(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: prompt.system }] },
      contents: [{ role: 'user', parts: [{ text: prompt.user }] }],
      generationConfig: { ...AI_GENERATION, responseMimeType: 'application/json' },
    }),
    fetchImpl,
    timeoutMs,
  });

  const text = extractText(response);
  if (typeof text !== 'string') throw new Error('Gemini returned no text');
  return JSON.parse(text.replace(CODE_FENCE, '').trim());
}
