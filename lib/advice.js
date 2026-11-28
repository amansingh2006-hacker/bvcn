import { ADVICE_LIMITS } from './config.js';
import { isRecord } from './guards.js';

/** @typedef {import('./types.js').Advice} Advice */
/** @typedef {import('./types.js').AdviceItem} AdviceItem */

/**
 * @param {unknown} value
 * @param {number} max
 * @returns {string}
 */
const clip = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/**
 * @param {unknown} items
 * @returns {AdviceItem[]} only items that have a title, detail and impact
 */
function cleanItems(items) {
  if (!Array.isArray(items)) return [];
  return items
    .slice(0, ADVICE_LIMITS.itemsPerGroup)
    .map((item) => ({
      title: clip(isRecord(item) && item.title, ADVICE_LIMITS.title),
      detail: clip(isRecord(item) && item.detail, ADVICE_LIMITS.detail),
      impact: clip(isRecord(item) && item.impact, ADVICE_LIMITS.impact),
    }))
    .filter((item) => item.title && item.detail && item.impact);
}

/**
 * Checks and trims model output before it reaches the user.
 * @param {unknown} raw
 * @returns {Advice | null} null when the shape is unusable
 */
export function sanitizeAdvice(raw) {
  if (!isRecord(raw)) return null;
  const advice = {
    summary: clip(raw.summary, ADVICE_LIMITS.summary),
    routines: cleanItems(raw.routines),
    indoor: cleanItems(raw.indoor),
    alternatives: cleanItems(raw.alternatives),
  };
  const complete =
    advice.summary && advice.routines.length && advice.indoor.length && advice.alternatives.length;
  return complete ? advice : null;
}
