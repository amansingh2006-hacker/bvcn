import { byId } from './dom.js';
import { initApp } from './app.js';

initApp({
  form: /** @type {HTMLFormElement} */ (byId('form')),
  cityInput: /** @type {HTMLInputElement} */ (byId('city')),
  errorBox: byId('form-error'),
  status: byId('status'),
  results: byId('results'),
  submitButton: /** @type {HTMLButtonElement} */ (byId('submit')),
});
