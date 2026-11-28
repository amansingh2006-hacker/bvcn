/**
 * Shared JSDoc types. This file has no runtime code.
 *
 * @typedef {'children' | 'elderly' | 'respiratory' | 'pregnant'} HouseholdFlag
 * @typedef {'walk' | 'cycle' | 'public_transit' | 'two_wheeler' | 'car'} Commute
 * @typedef {'lpg' | 'induction' | 'biomass' | 'other'} Cooking
 * @typedef {'none' | 'electric' | 'biomass_or_coal'} Heating
 *
 * @typedef {object} Profile
 * @property {string} city
 * @property {HouseholdFlag[]} household
 * @property {Commute} commute
 * @property {Cooking} cooking
 * @property {Heating} heating
 * @property {boolean} purifier
 * @property {boolean} ac
 *
 * @typedef {object} Location
 * @property {string} name
 * @property {string | null} region
 * @property {string | null} country
 * @property {number} latitude
 * @property {number} longitude
 *
 * @typedef {object} AqiCategory
 * @property {number} level 0 (good) to 5 (hazardous)
 * @property {string} key
 * @property {string} label
 *
 * @typedef {object} AirQuality
 * @property {number} aqi
 * @property {number | null} pm25
 * @property {number | null} pm10
 * @property {string | null} time
 * @property {AqiCategory} category
 *
 * @typedef {object} AdviceItem
 * @property {string} title
 * @property {string} detail
 * @property {string} impact
 *
 * @typedef {object} Advice
 * @property {string} summary
 * @property {AdviceItem[]} routines
 * @property {AdviceItem[]} indoor
 * @property {AdviceItem[]} alternatives
 *
 * @typedef {object} Logger
 * @property {(event: string, detail: unknown) => void} error
 * @property {(event: string, detail: unknown) => void} warn
 *
 * @typedef {(key: string) => { allowed: boolean, retryAfter: number }} RateLimiter
 *
 * @typedef {object} PlanResponse
 * @property {'ai' | 'fallback'} source
 * @property {{ name: string, region: string | null, country: string | null }} location
 * @property {{ aqi: number, category: string, level: number, pm25: number | null, pm10: number | null, time: string | null }} air
 * @property {Advice} advice
 */

export {};
