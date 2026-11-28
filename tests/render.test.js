import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './support/fake-dom.js';
import { renderLoading, renderPlaceholder, renderPlan } from '../public/js/render.js';

installFakeDom();

const item = (title) => ({ title, detail: `${title} detail`, impact: `${title} impact` });
const data = (overrides = {}) => ({
  source: 'ai',
  location: { name: 'Kanpur', region: 'Uttar Pradesh', country: 'India' },
  air: { aqi: 230, category: 'Very unhealthy', level: 4, pm25: 140.2, pm10: null, time: null },
  advice: {
    summary: 'Stay indoors.',
    routines: [item('Routine A')],
    indoor: [item('Indoor A'), item('Indoor B')],
    alternatives: [item('Alt A')],
  },
  ...overrides,
});

test('renderPlan shows the reading as text, not colour alone', () => {
  const { content } = renderPlan(data());
  const text = content.textContent;
  assert.ok(text.includes('230'));
  assert.ok(text.includes('Very unhealthy'));
  assert.ok(text.includes('Kanpur, Uttar Pradesh, India'));
  assert.ok(text.includes('level 5 of 6'));
  assert.ok(text.includes('PM2.5 140.2'));
  assert.ok(!text.includes('PM10'), 'missing PM10 is left out');
});

test('renderPlan returns a focusable heading for keyboard and screen reader users', () => {
  const { content, heading } = renderPlan(data());
  assert.equal(heading.tagName, 'H2');
  assert.equal(heading.getAttribute('tabindex'), '-1');
  assert.equal(heading.textContent, 'Your air plan for Kanpur');
  assert.equal(content.children[0], heading);
});

test('renderPlan keeps a clean heading order: h2 > h3 groups > h4 items', () => {
  const { content } = renderPlan(data());
  const tags = (tag) => content.findAll((node) => node.tagName === tag).map((node) => node.textContent);
  assert.deepEqual(tags('H3'), ['Your daily routine', 'Cleaner air indoors', 'Lower-emission alternatives']);
  assert.deepEqual(tags('H4'), ['Routine A', 'Indoor A', 'Indoor B', 'Alt A']);
});

test('renderPlan marks the active scale step and hides the scale from screen readers', () => {
  const { content } = renderPlan(data());
  const [scale] = content.findAll((node) => node.className === 'scale');
  assert.equal(scale.getAttribute('aria-hidden'), 'true');
  assert.equal(scale.children.length, 6);
  assert.deepEqual(scale.children.map((step) => step.className), ['', '', '', '', 'on', '']);
});

test('renderPlan renders AI text as plain text, never as HTML', () => {
  const hostile = '<img src=x onerror=alert(1)>';
  const { content } = renderPlan(data({ advice: { ...data().advice, summary: hostile, routines: [item(hostile)] } }));
  assert.ok(content.textContent.includes(hostile));
  assert.equal(content.findAll((node) => node.tagName === 'IMG').length, 0);
});

test('renderPlan explains where the plan came from', () => {
  assert.ok(renderPlan(data()).content.textContent.includes('written by AI'));
  assert.ok(renderPlan(data({ source: 'fallback' })).content.textContent.includes('built-in guidance'));
});

test('placeholder and loading views', () => {
  assert.ok(renderPlaceholder().textContent.includes('Your plan appears here'));
  assert.equal(renderLoading().getAttribute('aria-hidden'), 'true');
});

test('the AQI headline reads naturally for screen readers', () => {
  const { content } = renderPlan(data());
  const [headline] = content.findAll((node) => node.className === 'big');
  assert.equal(headline.textContent, 'Air quality index 230, Very unhealthy');
  const visible = headline.findAll((node) => node.className === 'num' || node.className === 'cat');
  assert.equal(visible.length, 2);
});

test('renderPlan leaves out missing particle readings and tolerates an unknown source', () => {
  const noParticles = data({ air: { ...data().air, pm25: null, pm10: null }, source: 'something-else' });
  const text = renderPlan(noParticles).content.textContent;
  assert.ok(!text.includes('PM2.5') && !text.includes('PM10'));
  assert.ok(text.includes('built-in guidance'));
});
