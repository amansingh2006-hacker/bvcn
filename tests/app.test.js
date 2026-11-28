import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeNode, installFakeDom } from './support/fake-dom.js';
import { ApiError } from '../public/js/api.js';
import { initApp } from '../public/js/app.js';

installFakeDom();

const plan = {
  source: 'ai',
  location: { name: 'Kanpur', region: null, country: 'India' },
  air: { aqi: 120, category: 'Unhealthy for sensitive groups', level: 2, pm25: 40, pm10: 70, time: null },
  advice: {
    summary: 'Be careful.',
    routines: [{ title: 'R', detail: 'd', impact: 'i' }],
    indoor: [{ title: 'I', detail: 'd', impact: 'i' }],
    alternatives: [{ title: 'A', detail: 'd', impact: 'i' }],
  },
};

function setup({ profile = { city: 'Kanpur' }, requestAdvice = async () => plan } = {}) {
  const elements = {
    form: new FakeNode('form'),
    cityInput: new FakeNode('input'),
    errorBox: new FakeNode('p'),
    status: new FakeNode('p'),
    results: new FakeNode('section'),
    submitButton: new FakeNode('button'),
  };
  elements.errorBox.hidden = true;
  const statuses = [];
  Object.defineProperty(elements.status, 'textContent', {
    get: () => statuses.at(-1) ?? '',
    set: (value) => statuses.push(value),
  });
  initApp(elements, { readProfile: () => profile, requestAdvice });
  const submit = () => elements.form.listeners.submit({ preventDefault() {} });
  return { elements, submit, statuses };
}

test('shows a plan and moves focus to its heading', async () => {
  const { elements, submit } = setup();
  await submit();
  assert.ok(elements.results.textContent.includes('Your air plan for Kanpur'));
  assert.equal(FakeNode.focused.tagName, 'H2');
  assert.equal(elements.errorBox.hidden, true);
  assert.equal(elements.submitButton.disabled, false);
  assert.equal(elements.submitButton.textContent, 'Get my air plan');
});

test('announces progress while loading and clears it afterwards', async () => {
  const { elements, submit, statuses } = setup({
    requestAdvice: async () => {
      assert.equal(elements.submitButton.disabled, true);
      assert.equal(elements.results.getAttribute('aria-busy'), 'true');
      return plan;
    },
  });
  await submit();
  assert.deepEqual(statuses, ['Checking the air and building your plan.', '']);
  assert.equal(elements.results.getAttribute('aria-busy'), 'false');
});

test('asks for a city and focuses the field when it is missing', async () => {
  const { elements, submit } = setup({ profile: { city: ' ' } });
  await submit();
  assert.equal(elements.errorBox.textContent, 'Enter your city name.');
  assert.equal(elements.errorBox.hidden, false);
  assert.equal(elements.cityInput.getAttribute('aria-invalid'), 'true');
  assert.equal(FakeNode.focused, elements.cityInput);
});

test('shows the server message and flags the city for city errors', async () => {
  const { elements, submit } = setup({
    requestAdvice: async () => {
      throw new ApiError('City not found.', 404);
    },
  });
  await submit();
  assert.equal(elements.errorBox.textContent, 'City not found.');
  assert.equal(elements.cityInput.getAttribute('aria-invalid'), 'true');
  assert.ok(elements.results.textContent.includes('Your plan appears here'));
});

test('does not blame the city for rate limit errors', async () => {
  const { elements, submit } = setup({
    requestAdvice: async () => {
      throw new ApiError('Too many requests.', 429);
    },
  });
  await submit();
  assert.equal(elements.errorBox.textContent, 'Too many requests.');
  assert.equal(elements.cityInput.getAttribute('aria-invalid'), null);
});

test('shows a network message for unexpected failures', async () => {
  const { elements, submit } = setup({
    requestAdvice: async () => {
      throw new TypeError('Failed to fetch');
    },
  });
  await submit();
  assert.ok(elements.errorBox.textContent.includes('Could not reach the server'));
});

test('clears the previous error on the next submit', async () => {
  let fail = true;
  const { elements, submit } = setup({
    requestAdvice: async () => {
      if (fail) throw new ApiError('Oops.', 500);
      return plan;
    },
  });
  await submit();
  assert.equal(elements.errorBox.hidden, false);
  fail = false;
  await submit();
  assert.equal(elements.errorBox.hidden, true);
  assert.equal(elements.errorBox.textContent, '');
});
