import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COMMUTE, COOKING, HEATING, HOUSEHOLD } from '../lib/validate.js';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const mainJs = readFileSync(new URL('../public/js/main.js', import.meta.url), 'utf8');

const values = (fragment) => [...fragment.matchAll(/value="([^"]+)"/g)].map((match) => match[1]);
const selectOptions = (id) => {
  const select = html.match(new RegExp(`<select id="${id}"[^>]*>([\\s\\S]*?)</select>`));
  assert.ok(select, `select #${id} exists`);
  return values(select[1]);
};

test('form options match the server whitelist', () => {
  assert.deepEqual(selectOptions('commute').sort(), [...COMMUTE].sort());
  assert.deepEqual(selectOptions('cooking').sort(), [...COOKING].sort());
  assert.deepEqual(selectOptions('heating').sort(), [...HEATING].sort());
  const household = [...html.matchAll(/name="household" value="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(household.sort(), [...HOUSEHOLD].sort());
});

test('every element id the script needs exists in the page', () => {
  for (const [, id] of mainJs.matchAll(/byId\('([^']+)'\)/g)) {
    assert.ok(html.includes(`id="${id}"`), `#${id} is in index.html`);
  }
});

test('page has the basic accessibility structure', () => {
  assert.match(html, /<html lang="en">/);
  assert.equal([...html.matchAll(/<h1[\s>]/g)].length, 1, 'exactly one h1');
  assert.match(html, /<main id="main"/);
  assert.match(html, /<a class="skip" href="#main">/);
  assert.match(html, /<noscript>/);
  assert.match(html, /<meta name="viewport"/);
  assert.match(html, /<title>[^<]+<\/title>/);
});

test('every text input and select has a matching label', () => {
  const fields = [...html.matchAll(/<(?:input|select) id="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(fields.length >= 4);
  for (const id of fields) {
    assert.ok(html.includes(`<label for="${id}">`), `label for #${id}`);
  }
});

test('page uses no inline scripts or styles, as the CSP requires', () => {
  assert.ok(!/<script(?![^>]*\bsrc=)/.test(html), 'no inline script');
  assert.ok(!/\sstyle="/.test(html), 'no inline style attribute');
  assert.ok(!/<style[\s>]/.test(html), 'no style element');
});
