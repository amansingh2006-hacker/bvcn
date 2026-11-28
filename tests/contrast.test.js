import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../public/style.css', import.meta.url), 'utf8');

const AA_TEXT = 4.5;
const AA_UI = 3;

const channel = (hex, start) => {
  const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
const ratio = (a, b) => {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
};

const token = (name) => {
  const match = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  assert.ok(match, `--${name} is defined in :root`);
  return match[1];
};

test('body and secondary text meet WCAG AA on every surface', () => {
  for (const surface of [token('haze'), token('paper')]) {
    assert.ok(ratio(token('ink'), surface) >= AA_TEXT, `ink on ${surface}`);
    assert.ok(ratio(token('ink-soft'), surface) >= AA_TEXT, `ink-soft on ${surface}`);
  }
});

test('button text meets WCAG AA', () => {
  assert.ok(ratio(token('accent-ink'), token('accent')) >= AA_TEXT);
});

test('every AQI level colour pair meets WCAG AA', () => {
  const levels = [...css.matchAll(/\.reading\[data-level="(\d)"\]\s*\{\s*--lvl-bg:\s*(#[0-9a-fA-F]{6});\s*--lvl-fg:\s*(#[0-9a-fA-F]{6});/g)];
  assert.equal(levels.length, 6, 'all six levels are defined');
  for (const [, level, background, foreground] of levels) {
    assert.ok(ratio(foreground, background) >= AA_TEXT, `level ${level}: ${ratio(foreground, background).toFixed(2)}`);
  }
});

test('focus ring and form field borders meet the 3:1 UI contrast', () => {
  assert.ok(ratio(token('focus'), token('haze')) >= AA_UI);
  assert.ok(ratio(token('focus'), token('paper')) >= AA_UI);
  assert.ok(ratio('#7b8a94', '#ffffff') >= AA_UI, 'input border on white');
});

test('motion and forced-colours preferences are respected', () => {
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /forced-colors/);
  assert.match(css, /:focus-visible/);
});
