import { AQI_LEVEL } from './config.js';
import { ITEMS, SELF_POWERED_MODE, SUMMARY_TAIL, WHO } from './fallback-content.js';

/** @typedef {import('./types.js').Profile} Profile */
/** @typedef {import('./types.js').AirQuality} AirQuality */
/** @typedef {import('./types.js').Advice} Advice */
/** @typedef {import('./types.js').AdviceItem} AdviceItem */

const MAX_ITEMS = 4;

/** @param {Profile} profile */
const isMotorised = (profile) => profile.commute === 'car' || profile.commute === 'two_wheeler';
/** @param {Profile} profile */
const burnsBiomass = (profile) => profile.cooking === 'biomass' || profile.cooking === 'other';

/**
 * Returns a copy of a fixed item so callers can never change the shared texts.
 * @param {string} key
 * @returns {AdviceItem}
 */
const item = (key) => ({ ...ITEMS[key] });

/**
 * @param {Profile} profile
 * @param {AirQuality} air
 * @returns {string}
 */
function buildSummary(profile, air) {
  const { level, label } = air.category;
  const opening = `Air is ${label.toLowerCase()} (AQI ${air.aqi}).`;
  if (level >= AQI_LEVEL.unhealthy) {
    const who = profile.household.length ? WHO.vulnerable : WHO.everyone;
    return `${opening} ${SUMMARY_TAIL.severe.replace('{who}', who)}`;
  }
  if (level >= AQI_LEVEL.sensitive) return `${opening} ${SUMMARY_TAIL.sensitive}`;
  return `${opening} ${SUMMARY_TAIL.normal}`;
}

/**
 * @param {Profile} profile
 * @returns {AdviceItem}
 */
function commuteItem(profile) {
  if (isMotorised(profile)) return item('shareRides');
  const keep = item('keepCommute');
  return { ...keep, detail: keep.detail.replace('{mode}', SELF_POWERED_MODE[profile.commute]) };
}

/**
 * @param {Profile} profile
 * @param {AirQuality} air
 * @returns {AdviceItem[]}
 */
function buildRoutines(profile, air) {
  const { level } = air.category;
  const poor = level >= AQI_LEVEL.sensitive;
  const routines = [
    item(level >= AQI_LEVEL.unhealthy ? 'middayActivity' : 'middayErrands'),
    commuteItem(profile),
    item(poor ? 'maskNow' : 'maskReady'),
  ];
  if (profile.household.length > 0 && poor) routines.push(item('stayIndoors'));
  return routines;
}

/**
 * @param {Profile} profile
 * @param {AirQuality} air
 * @returns {AdviceItem[]}
 */
function buildIndoor(profile, air) {
  const severe = air.category.level >= AQI_LEVEL.unhealthy;
  return [
    item(severe ? 'ventilateClosed' : 'ventilateOpen'),
    item(profile.purifier ? 'usePurifier' : 'sealGaps'),
    item(burnsBiomass(profile) ? 'cookVented' : 'cookExhaust'),
    item('dampMop'),
  ];
}

/**
 * @param {Profile} profile
 * @returns {AdviceItem[]}
 */
function buildAlternatives(profile) {
  return [
    item(profile.heating === 'biomass_or_coal' ? 'replaceFires' : 'noBurning'),
    item('efficientAppliances'),
    item('neighbourhoodAction'),
  ];
}

/**
 * Rule-based advice used when the AI is unavailable, so the app always answers.
 * @param {Profile} profile
 * @param {AirQuality} air
 * @returns {Advice}
 */
export function fallbackAdvice(profile, air) {
  return {
    summary: buildSummary(profile, air),
    routines: buildRoutines(profile, air).slice(0, MAX_ITEMS),
    indoor: buildIndoor(profile, air).slice(0, MAX_ITEMS),
    alternatives: buildAlternatives(profile).slice(0, MAX_ITEMS),
  };
}
