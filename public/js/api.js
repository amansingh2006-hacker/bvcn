const ENDPOINT = '/api/advice';
const DEFAULT_ERROR = 'Something went wrong. Try again.';

/** An error whose message is safe to show to the user. */
export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {number} [status] HTTP status returned by the server
   */
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * Sends the profile to the server and returns the plan.
 * @param {object} profile
 * @param {typeof fetch} [fetchImpl]
 */
export async function requestAdvice(profile, fetchImpl = fetch) {
  const response = await fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(body.error || DEFAULT_ERROR, response.status);
  return body;
}

/**
 * Reads the form into the request payload.
 * @param {HTMLFormElement} form
 */
export function readProfile(form) {
  const data = new FormData(form);
  return {
    city: String(data.get('city') ?? '').trim(),
    household: data.getAll('household'),
    commute: data.get('commute'),
    cooking: data.get('cooking'),
    heating: data.get('heating'),
    purifier: data.has('purifier'),
    ac: data.has('ac'),
  };
}
