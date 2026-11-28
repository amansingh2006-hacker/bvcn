import { ApiError, readProfile, requestAdvice } from './api.js';
import { renderLoading, renderPlaceholder, renderPlan } from './render.js';

const MIN_CITY_LENGTH = 2;
const BUTTON_LABEL = { idle: 'Get my air plan', busy: 'Checking the air…' };
const MESSAGES = {
  cityRequired: 'Enter your city name.',
  loading: 'Checking the air and building your plan.',
  network: 'Could not reach the server. Check your connection and try again.',
};
/** Server statuses that mean the city value itself was the problem. */
const CITY_ERROR_STATUSES = new Set([400, 404]);

/**
 * @typedef {object} AppElements
 * @property {HTMLFormElement} form
 * @property {HTMLInputElement} cityInput
 * @property {HTMLElement} errorBox  shows errors and is announced by screen readers (role="alert")
 * @property {HTMLElement} status    visually hidden polite live region for progress messages
 * @property {HTMLElement} results
 * @property {HTMLButtonElement} submitButton
 */

/**
 * Wires the form to the API. Services can be replaced in tests.
 *
 * @param {AppElements} elements
 * @param {{ readProfile: typeof readProfile, requestAdvice: typeof requestAdvice }} [services]
 */
export function initApp(elements, services = { readProfile, requestAdvice }) {
  const { form, cityInput, errorBox, status, results, submitButton } = elements;

  /**
   * @param {string} message
   * @param {{ cityRelated?: boolean }} [options]
   */
  function showError(message, { cityRelated = false } = {}) {
    errorBox.textContent = message;
    errorBox.hidden = false;
    if (cityRelated) cityInput.setAttribute('aria-invalid', 'true');
  }

  function clearError() {
    errorBox.textContent = '';
    errorBox.hidden = true;
    cityInput.removeAttribute('aria-invalid');
  }

  /** @param {boolean} isLoading */
  function setLoading(isLoading) {
    submitButton.disabled = isLoading;
    submitButton.textContent = isLoading ? BUTTON_LABEL.busy : BUTTON_LABEL.idle;
    results.setAttribute('aria-busy', String(isLoading));
    status.textContent = isLoading ? MESSAGES.loading : '';
    if (isLoading) results.replaceChildren(renderLoading());
  }

  /** @param {unknown} error */
  function showFailure(error) {
    results.replaceChildren(renderPlaceholder());
    if (error instanceof ApiError) {
      showError(error.message, { cityRelated: CITY_ERROR_STATUSES.has(error.status) });
    } else {
      showError(MESSAGES.network);
    }
  }

  /** @param {Event} event */
  async function handleSubmit(event) {
    event.preventDefault();
    clearError();

    const profile = services.readProfile(form);
    if (profile.city.length < MIN_CITY_LENGTH) {
      showError(MESSAGES.cityRequired, { cityRelated: true });
      cityInput.focus();
      return;
    }

    setLoading(true);
    try {
      const data = await services.requestAdvice(profile);
      setLoading(false);
      const { content, heading } = renderPlan(data);
      results.replaceChildren(content);
      heading.focus();
    } catch (error) {
      setLoading(false);
      showFailure(error);
    }
  }

  form.addEventListener('submit', handleSubmit);
}
