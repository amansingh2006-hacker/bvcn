const CLEANUP_THRESHOLD = 5000;

/**
 * Fixed-window, in-memory rate limiter. On serverless it is per warm instance,
 * so treat it as a basic abuse guard rather than a strict quota.
 *
 * @param {{ windowMs: number, max: number, now?: () => number }} options
 * @returns {(key: string) => { allowed: boolean, retryAfter: number }}
 */
export function createLimiter({ windowMs, max, now = Date.now }) {
  const windows = new Map();

  /** @param {number} time */
  function dropExpired(time) {
    for (const [key, entry] of windows) {
      if (entry.resetAt <= time) windows.delete(key);
    }
  }

  return function check(key) {
    const time = now();
    if (windows.size > CLEANUP_THRESHOLD) dropExpired(time);

    let entry = windows.get(key);
    if (!entry || entry.resetAt <= time) {
      entry = { count: 0, resetAt: time + windowMs };
      windows.set(key, entry);
    }
    entry.count += 1;

    if (entry.count <= max) return { allowed: true, retryAfter: 0 };
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((entry.resetAt - time) / 1000)) };
  };
}
