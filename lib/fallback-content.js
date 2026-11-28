/**
 * Fixed texts for the rule-based fallback advice.
 * They live apart from the logic in fallback.js, which only decides which ones to use.
 */

/** @typedef {import('./types.js').AdviceItem} AdviceItem */

/**
 * How a self-powered commute is described in the "keep your commute" tip.
 * @type {Readonly<Record<string, string>>}
 */
export const SELF_POWERED_MODE = Object.freeze({
  cycle: 'bike',
  walk: 'foot',
  public_transit: 'public transport',
});

export const WHO = Object.freeze({
  vulnerable: 'the vulnerable members of your home',
  everyone: 'everyone at home',
});

/** Second sentence of the summary. `{who}` is replaced by one of the WHO values. */
export const SUMMARY_TAIL = Object.freeze({
  severe: 'Limit outdoor time, keep windows shut at peak hours and protect {who} first.',
  sensitive:
    'Sensitive people should cut back on long outdoor exposure; plan errands for the cleaner part of the day.',
  normal:
    'Normal routines are fine; these habits keep your footprint low and prepare you for smoggier days.',
});

/** Text shared by items that differ only in their title or one sentence. */
const MIDDAY = {
  detail:
    'In winter, smog usually peaks early morning and late evening. Walks, school runs and exercise are better in the afternoon sun.',
  impact: 'Lowers how much polluted air you breathe during the worst hours of the day.',
};
const MASK = {
  detail:
    'Cloth and surgical masks do little against fine smoke particles. Choose an N95/FFP2 that seals around the nose and cheeks.',
  impact:
    'A properly fitted N95 filters at least 95% of fine particles in lab tests, cutting what reaches your lungs.',
};
const VENTILATION = {
  impact:
    'Limits how much outdoor smog enters while still removing indoor pollutants like cooking fumes.',
};

/** @type {Readonly<Record<string, Readonly<AdviceItem>>>} */
export const ITEMS = Object.freeze({
  // Daily routine
  middayErrands: {
    title: 'Schedule errands for midday',
    ...MIDDAY,
  },
  middayActivity: {
    title: 'Move outdoor activity to midday',
    ...MIDDAY,
  },
  shareRides: {
    title: 'Share rides or switch one trip to transit',
    detail:
      'Pick one or two days a week to use public transport, carpool, or combine errands into a single trip.',
    impact:
      'A typical petrol car emits roughly 0.8 kg CO2 over a 5 km trip; sharing or switching cuts that per person and reduces local traffic smog.',
  },
  keepCommute: {
    title: 'Keep your low-emission commute',
    detail:
      'You already travel by {mode}. On bad-air days choose quieter lanes away from heavy traffic.',
    impact:
      'Zero tailpipe emissions from your trip, and lower exposure than walking next to busy roads.',
  },
  maskNow: {
    title: 'Wear a well-fitted N95/FFP2 mask outdoors',
    ...MASK,
  },
  maskReady: {
    title: 'Keep a mask handy for bad-air days',
    ...MASK,
  },
  stayIndoors: {
    title: 'Keep vulnerable family members indoors on bad days',
    detail:
      'Children, older adults and anyone with asthma should skip outdoor play and walks when AQI is above 150. Contact a doctor if symptoms such as breathlessness or persistent cough appear.',
    impact: 'Reduces exposure for the people most affected by fine particles.',
  },

  // Indoor air
  ventilateClosed: {
    title: 'Ventilate when the air is cleanest',
    detail:
      'Keep windows closed during early morning and evening. Open them briefly in the afternoon, then close again.',
    ...VENTILATION,
  },
  ventilateOpen: {
    title: 'Ventilate when the air is cleanest',
    detail:
      'Open windows for a few minutes in the afternoon to refresh the air, and close them at dusk when smog builds.',
    ...VENTILATION,
  },
  usePurifier: {
    title: 'Run your purifier in the bedroom or main room',
    detail:
      'Keep doors closed, place it away from walls and run it on a medium or high setting during peak smog hours. Replace filters on schedule.',
    impact:
      'A HEPA purifier in a closed room can substantially lower indoor fine-particle levels compared with no filtration.',
  },
  sealGaps: {
    title: 'Seal gaps and keep one clean room',
    detail:
      'Close door and window gaps with draught strips and choose one room, ideally the bedroom, to keep shut. A DIY box-fan filter with a HEPA filter is a low-cost option.',
    impact:
      'Reduces the amount of outdoor particle pollution entering the room where you spend the most time.',
  },
  cookVented: {
    title: 'Cook with a hood or open window',
    detail:
      'Use the exhaust fan or crack a window while cooking, and keep children away from the kitchen. Switching to LPG or induction removes the smoke source.',
    impact:
      'Cooking smoke from biomass fuels is a major source of indoor fine particles; venting or switching sharply cuts it.',
  },
  cookExhaust: {
    title: 'Use the kitchen exhaust while cooking',
    detail:
      'Run the chimney or exhaust fan during and 10 minutes after cooking, especially when frying.',
    impact: 'Clears cooking particles and gases that would otherwise add to indoor pollution.',
  },
  dampMop: {
    title: 'Damp-mop instead of dry sweeping',
    detail:
      'Use a wet cloth on floors and surfaces so settled dust is not stirred back into the air.',
    impact: 'Reduces re-suspended dust in your home.',
  },

  // Lower-emission alternatives
  replaceFires: {
    title: 'Replace coal or wood fires with safer warmth',
    detail:
      'Use layered clothing, thermal wear, hot water bottles or an electric room heater instead of burning wood, coal or waste.',
    impact:
      'Removes a local source of smoke that adds to neighbourhood smog and indoor pollutants.',
  },
  noBurning: {
    title: 'Never burn waste or leaves to keep warm',
    detail:
      'Open burning of leaves, plastic and trash is a common winter smog source. Compost leaves or give them to municipal pickup.',
    impact: 'Prevents a direct source of fine particles and toxic fumes in your neighbourhood.',
  },
  efficientAppliances: {
    title: 'Choose efficient, low-emission appliances',
    detail:
      'When replacing appliances, pick efficient models and LED lighting, and switch off devices that are not in use.',
    impact: 'Less electricity used means lower emissions from power generation.',
  },
  neighbourhoodAction: {
    title: 'Organise a neighbourhood action',
    detail:
      'Agree with neighbours on no waste burning, carpooling for school runs and reporting local burning to the municipal helpline.',
    impact: 'Local sources add up; community action lowers smog for the whole street.',
  },
});
