import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom, fakeDocument, FakeNode } from './support/fake-dom.js';
import { byId, el } from '../public/js/dom.js';

installFakeDom();

test('el sets class and text', () => {
  const node = el('p', 'note', 'hello');
  assert.equal(node.tagName, 'P');
  assert.equal(node.className, 'note');
  assert.equal(node.textContent, 'hello');
});

test('byId returns the element or fails loudly', () => {
  const found = new FakeNode('div');
  fakeDocument.getElementById = (id) => (id === 'here' ? found : null);
  assert.equal(byId('here'), found);
  assert.throws(() => byId('missing'), /Missing element #missing/);
});
