/**
 * Small TTL cache with a size cap. It lives as long as a warm serverless instance.
 *
 * @param {{ ttlMs: number, maxEntries?: number, now?: () => number }} options
 */
export function createCache({ ttlMs, maxEntries = 200, now = Date.now }) {
  const store = new Map();

  /** @param {string} key */
  function get(key) {
    const hit = store.get(key);
    if (!hit) return undefined;
    if (hit.expires <= now()) {
      store.delete(key);
      return undefined;
    }
    return hit.value;
  }

  /**
   * @param {string} key
   * @param {unknown} value
   */
  function set(key, value) {
    if (store.size >= maxEntries) store.delete(store.keys().next().value);
    store.set(key, { value, expires: now() + ttlMs });
  }

  /**
   * Returns the cached value, or calls `loader` and caches a truthy result.
   * @param {string} key
   * @param {() => Promise<any>} loader
   */
  async function getOrLoad(key, loader) {
    const cached = get(key);
    if (cached !== undefined) return cached;
    const value = await loader();
    if (value) set(key, value);
    return value;
  }

  return { get, set, getOrLoad };
}
