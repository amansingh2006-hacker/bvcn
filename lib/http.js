import { TIMEOUT_MS } from './config.js';

/**
 * Fetches JSON with a timeout. Throws on network errors, timeouts and non-2xx responses.
 *
 * @param {string} url
 * @param {RequestInit & { timeoutMs?: number, fetchImpl?: typeof fetch }} [options]
 * @returns {Promise<any>}
 */
export async function fetchJson(url, options = {}) {
  const { timeoutMs = TIMEOUT_MS.upstream, fetchImpl = fetch, ...init } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      ...init,
      signal: controller.signal,
      headers: { accept: 'application/json', ...init.headers },
    });
    if (!response.ok) {
      throw new Error(`${new URL(url).host} responded ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}
