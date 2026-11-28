# Clear Air Home – Urban Air Quality Assistant

A GenAI assistant that helps families handle severe winter smog. Enter a city and a few household details, and it checks today's live air quality, then builds:

- a **daily routine** (when to go out, commute, masks)
- **indoor air hacks** (ventilation, purifier use, cooking)
- **lower-emission alternatives** (heating, waste burning, appliances)

Every suggestion has an **Impact** line that explains what that choice changes.

## How it works

1. The browser posts a validated profile to `/api/advice`.
2. The server geocodes the city and fetches live US AQI, PM2.5 and PM10 from [Open-Meteo](https://open-meteo.com) (no API key).
3. Gemini writes the plan as JSON from structured data. If the AI call fails or returns a bad shape, a rule-based fallback answers instead, so the app always works.

```
Browser ──POST──▶ api/advice.js ──▶ lib/handler.js
                                      ├─ validate.js      check and whitelist input
                                      ├─ openmeteo.js     geocode + live AQI (cached)
                                      ├─ prompt.js        build the AI prompt from data only
                                      ├─ gemini.js        call Gemini, parse JSON
                                      ├─ advice.js        check and trim AI output
                                      └─ fallback.js      rule-based plan if AI fails
```

## Project layout

```
api/advice.js         Vercel serverless function (one line: exports the handler)
lib/handler.js        request flow, split into small single-purpose steps
lib/config.js         limits, TTLs, timeouts and other tunables
lib/validate.js       input validation
lib/openmeteo.js      geocoding and air quality clients
lib/aqi.js            AQI categories and response parsing
lib/gemini.js         Gemini client
lib/prompt.js         prompt construction
lib/advice.js         AI output checking
lib/fallback.js       rule-based advice (chooses which texts to use)
lib/fallback-content.js  the fixed advice texts, kept apart from the logic
lib/http.js           fetch with timeout
lib/cache.js          TTL cache
lib/ratelimit.js      rate limiter
lib/logger.js         structured error logging
lib/errors.js         HttpError
lib/guards.js         shared type guards
lib/types.js          shared JSDoc types
public/js/            frontend ES modules: app.js (behaviour), render.js (views), api.js, dom.js
public/               static page and CSS (no build step)
tests/                node:test suites; tests/support has a tiny fake DOM
```

## Develop

Needs Node 20 or newer. The app itself has no runtime dependencies; ESLint and Prettier are dev tools only.

```bash
npm install
npm test               # run the tests (no install needed for this)
npm run test:coverage  # tests with a coverage report
npm run lint           # ESLint
npm run typecheck      # TypeScript checks the JSDoc types, no TS code needed
npm run format         # Prettier
npm run check          # lint + typecheck + tests
npx vercel dev         # run the site and API locally
```

CI (`.github/workflows/ci.yml`) runs lint, type-check and tests on Node 20 and 22. After the first `npm install`, commit the generated `package-lock.json` so installs are reproducible.

## Deploy to Vercel

1. Push this folder to a **public** GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repository. Keep the default settings (no build command, no output directory).
3. Under **Environment Variables**, add `GEMINI_API_KEY` (free key from [Google AI Studio](https://aistudio.google.com/apikey)). Optionally add `GEMINI_MODEL`.
4. Click **Deploy**.

## Design decisions

**Code quality**
- ES modules throughout, small single-purpose functions, no nested ternaries, no magic numbers (see `lib/config.js`).
- Dependencies are passed in (`createHandler(overrides)`), so every part is testable without network.
- Errors use one `HttpError` type; the handler has a single place that turns errors into responses.
- Every function has JSDoc types, checked by `tsc` in strict mode (`npm run typecheck`, including unused-code checks). No TypeScript files are needed. ESLint, Prettier, `.editorconfig` and CI complete the setup.
- Frontend logic lives in `app.js` with injected services, separate from rendering in `render.js`.
- Form options are checked against the server whitelist by a test, so the HTML and the validator cannot drift apart.

**Security**
- The API key lives only in an environment variable and is sent in a header, never in a URL. `.env` is git-ignored.
- Input is validated: the city must match a strict pattern, everything else is a whitelisted option. Free text never goes into the AI prompt except the city name resolved by the geocoder, which reduces prompt-injection risk. The prompt also tells the model to treat profile values as data.
- AI output is parsed, shape-checked and length-limited, and the frontend renders it with `textContent` (no HTML injection).
- Limits: 4 KB body, JSON content type only, 10 requests per minute per IP (best effort per serverless instance).
- Security headers and a strict Content-Security-Policy are set in `vercel.json`.
- Users only see generic error messages. Logs record an event name and message, never request data.

**Efficiency**
- Geocoding is cached for 24 hours and air data for 10 minutes per warm instance.
- One AI call per request, with 5 s upstream and 12 s AI timeouts.
- No frontend framework or build step; the page is a few KB.

**Testing**
- 106 tests for validation, AQI logic, caching, rate limiting, the AI client, prompt building and fallback. Every file in `lib/` and `public/js/` has full line coverage.
- Handler tests cover success, fallback, every error status, caching and rate limiting, with all network calls mocked.
- Frontend tests (fake DOM) cover rendering, focus handling, loading, error and success flows, and that AI text is never inserted as HTML.
- HTML tests check labels, headings, landmarks and that no inline script or style breaks the CSP.
- A contrast test reads `style.css` and checks that every text and AQI colour pair meets WCAG AA (4.5:1) and that the focus ring and input borders meet 3:1.
- Config tests check the security headers in `vercel.json`, that the function timeout covers the AI timeout, that there are no runtime dependencies, and that `.env` is ignored.

**Accessibility**
- Semantic landmarks, skip link, real labels, fieldsets with legends.
- AQI is shown as a number and a text category, never colour alone. Screen readers hear "Air quality index 238, Very unhealthy".
- Clean heading order (h1, h2, h3, h4). After a plan loads, focus moves to its heading so keyboard and screen reader users land on the result.
- Progress is announced through a polite status region; errors use `role="alert"`, and the city field gets `aria-invalid` when the city is the problem.
- Visible focus, 44 px touch targets, `noscript` message, reduced-motion and forced-colors support.

## Notes

- Advice is general guidance, not medical advice.
- Impact statements are approximate and directional by design; the app does not invent precise health statistics.
