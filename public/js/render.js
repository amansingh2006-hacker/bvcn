import { el } from './dom.js';

/** @typedef {import('../../lib/types.js').PlanResponse} PlanResponse */
/** @typedef {import('../../lib/types.js').AdviceItem} AdviceItem */

const AQI_LEVEL_COUNT = 6;

/** @type {{ key: 'routines' | 'indoor' | 'alternatives', title: string }[]} */
const GROUPS = [
  { key: 'routines', title: 'Your daily routine' },
  { key: 'indoor', title: 'Cleaner air indoors' },
  { key: 'alternatives', title: 'Lower-emission alternatives' },
];

const SOURCE_NOTE = {
  ai: 'Plan written by AI from live air data and your answers.',
  fallback: 'AI is busy, so this plan comes from built-in guidance using live air data.',
};

/** @param {number} activeLevel */
function renderScale(activeLevel) {
  const scale = el('ul', 'scale');
  scale.setAttribute('aria-hidden', 'true');
  for (let level = 0; level < AQI_LEVEL_COUNT; level += 1) {
    scale.append(el('li', level === activeLevel ? 'on' : ''));
  }
  return scale;
}

/** @param {PlanResponse} data */
function renderReading(data) {
  const { air, location } = data;
  const place = [location.name, location.region, location.country].filter(Boolean).join(', ');
  const details = [`US AQI, level ${air.level + 1} of ${AQI_LEVEL_COUNT}`];
  if (air.pm25 !== null) details.push(`PM2.5 ${air.pm25} µg/m³`);
  if (air.pm10 !== null) details.push(`PM10 ${air.pm10} µg/m³`);

  const section = el('section', 'reading');
  section.dataset.level = String(air.level);
  section.setAttribute('aria-label', 'Current air quality');

  const headline = el('p', 'big');
  headline.append(
    el('span', 'sr-only', 'Air quality index '),
    el('span', 'num', String(air.aqi)),
    el('span', 'sr-only', ', '),
    el('span', 'cat', air.category),
  );

  section.append(el('p', 'place', place), headline, el('p', 'meta', details.join(', ')), renderScale(air.level));
  return section;
}

/** @param {AdviceItem} advice */
function renderItem(advice) {
  const { title, detail, impact } = advice;
  const impactLine = el('p', 'impact');
  impactLine.append(el('strong', '', 'Impact: '), impact);

  const item = el('li', 'item');
  item.append(el('h4', '', title), el('p', '', detail), impactLine);
  return item;
}

/**
 * @param {string} title
 * @param {AdviceItem[]} items
 */
function renderGroup(title, items) {
  const list = el('ul', 'items');
  list.append(...items.map(renderItem));

  const group = el('section', 'group');
  group.append(el('h3', '', title), list);
  return group;
}

/**
 * Builds the whole results view from an API response.
 * The heading is returned separately so the caller can move keyboard focus to it.
 *
 * @param {PlanResponse} data
 * @returns {{ content: DocumentFragment, heading: HTMLElement }}
 */
export function renderPlan(data) {
  const heading = el('h2', 'plan-title', `Your air plan for ${data.location.name}`);
  heading.setAttribute('tabindex', '-1');

  const content = document.createDocumentFragment();
  content.append(
    heading,
    renderReading(data),
    el('p', 'summary', data.advice.summary),
    ...GROUPS.map(({ key, title }) => renderGroup(title, data.advice[key])),
    el('p', 'source', SOURCE_NOTE[data.source] ?? SOURCE_NOTE.fallback),
  );
  return { content, heading };
}

/** Placeholder shown before the first result and after an error. */
export function renderPlaceholder() {
  return el('p', 'placeholder', 'Your plan appears here after you enter your city.');
}

/** Skeleton shown while the plan is loading. */
export function renderLoading() {
  const skeleton = el('div', 'skeleton');
  skeleton.setAttribute('aria-hidden', 'true');
  skeleton.append(el('span'), el('span'), el('span'));
  return skeleton;
}
