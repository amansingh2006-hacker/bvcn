import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TIMEOUT_MS } from '../lib/config.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const vercel = JSON.parse(read('../vercel.json'));
const pkg = JSON.parse(read('../package.json'));
const headers = Object.fromEntries(vercel.headers[0].headers.map(({ key, value }) => [key, value]));

test('security headers are configured for every route', () => {
  assert.equal(vercel.headers[0].source, '/(.*)');
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(headers['X-Frame-Options'], 'DENY');
  assert.equal(headers['Referrer-Policy'], 'no-referrer');
});

test('content security policy blocks inline code and framing', () => {
  const csp = headers['Content-Security-Policy'];
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
});

test('the function can live as long as the AI call may take', () => {
  const maxSeconds = vercel.functions['api/*.js'].maxDuration;
  const worstCaseMs = TIMEOUT_MS.upstream * 2 + TIMEOUT_MS.ai;
  assert.ok(maxSeconds * 1000 >= worstCaseMs, `${maxSeconds}s covers ${worstCaseMs}ms`);
});

test('package.json exposes the standard scripts and uses ES modules', () => {
  assert.equal(pkg.type, 'module');
  for (const script of ['test', 'lint', 'typecheck', 'check']) {
    assert.ok(pkg.scripts[script], `npm run ${script}`);
  }
  assert.equal(pkg.dependencies, undefined, 'no runtime dependencies');
});

test('secrets are git-ignored and the example file holds no real key', () => {
  const ignore = read('../.gitignore');
  assert.match(ignore, /^\.env$/m);
  assert.match(ignore, /^node_modules\/$/m);
  assert.match(read('../.env.example'), /^GEMINI_API_KEY=your_key_here$/m);
});
