/** @typedef {import('./types.js').Logger} Logger */

/**
 * Minimal structured logger. It only records an event name and an error message,
 * never request bodies, so no personal data or secrets end up in logs.
 *
 * @param {Pick<Console, 'error' | 'warn'>} [sink]
 * @returns {Logger}
 */
export function createLogger(sink = console) {
  /**
   * @param {'error' | 'warn'} method
   * @param {string} event
   * @param {unknown} detail
   */
  const write = (method, event, detail) => {
    const message = detail instanceof Error ? detail.message : detail;
    sink[method](JSON.stringify({ level: method, event, message }));
  };
  return {
    error: (event, detail) => write('error', event, detail),
    warn: (event, detail) => write('warn', event, detail),
  };
}
