import { isRecord } from './guards.js';

/** @typedef {import('./types.js').Profile} Profile */
/** @typedef {import('./types.js').HouseholdFlag} HouseholdFlag */
/** @typedef {import('./types.js').Commute} Commute */
/** @typedef {import('./types.js').Cooking} Cooking */
/** @typedef {import('./types.js').Heating} Heating */

/** @type {readonly HouseholdFlag[]} */
export const HOUSEHOLD = Object.freeze(['children', 'elderly', 'respiratory', 'pregnant']);
/** @type {readonly Commute[]} */
export const COMMUTE = Object.freeze(['walk', 'cycle', 'public_transit', 'two_wheeler', 'car']);
/** @type {readonly Cooking[]} */
export const COOKING = Object.freeze(['lpg', 'induction', 'biomass', 'other']);
/** @type {readonly Heating[]} */
export const HEATING = Object.freeze(['none', 'electric', 'biomass_or_coal']);

const CITY_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} .,'’-]{1,59}$/u;

/**
 * @param {string} error
 * @returns {{ ok: false, error: string }}
 */
const fail = (error) => ({ ok: false, error });

/**
 * @param {unknown} value
 * @returns {string | null} the cleaned city, or null when it is not a plausible place name
 */
function parseCity(value) {
  const city = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  return CITY_PATTERN.test(city) ? city : null;
}

/**
 * @param {unknown} value
 * @returns {value is HouseholdFlag}
 */
const isHouseholdFlag = (value) => HOUSEHOLD.some((flag) => flag === value);

/**
 * @param {unknown} value
 * @returns {HouseholdFlag[] | null} unique, whitelisted flags, or null when invalid
 */
function parseHousehold(value = []) {
  if (!Array.isArray(value) || value.length > HOUSEHOLD.length) return null;
  const flags = [...new Set(value)].filter(isHouseholdFlag);
  return flags.length === new Set(value).size ? flags : null;
}

/**
 * @template {string} T
 * @param {unknown} value
 * @param {readonly T[]} allowed
 * @returns {T | null}
 */
function pickChoice(value, allowed) {
  return allowed.find((choice) => choice === value) ?? null;
}

/**
 * Validates and normalises a request body.
 * Everything except the city is a whitelisted option, so free text cannot reach the AI prompt.
 *
 * @param {unknown} body
 * @returns {{ ok: true, value: Profile } | { ok: false, error: string }}
 */
export function validateInput(body) {
  if (!isRecord(body)) return fail('Request body must be a JSON object.');

  const city = parseCity(body.city);
  if (!city) return fail('Enter a city name using letters only (2–60 characters).');

  const household = parseHousehold(body.household);
  if (!household) return fail('Invalid household selection.');

  const commute = pickChoice(body.commute, COMMUTE);
  if (!commute) return fail('Invalid value for commute.');
  const cooking = pickChoice(body.cooking, COOKING);
  if (!cooking) return fail('Invalid value for cooking.');
  const heating = pickChoice(body.heating, HEATING);
  if (!heating) return fail('Invalid value for heating.');

  return {
    ok: true,
    value: {
      city,
      household,
      commute,
      cooking,
      heating,
      purifier: body.purifier === true,
      ac: body.ac === true,
    },
  };
}
