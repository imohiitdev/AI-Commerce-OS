import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import rateLimit from 'express-rate-limit';

import { makeEnvelopeHandler } from '../../../src/middlewares/rateLimiter.middleware.js';
import { isOriginAllowed } from '../../../src/utils/isOriginAllowed.js';

/**
 * security.test.js
 *
 * Formal, permanent test suite for Sprint 10 Feature 2: rate limiting
 * and CORS origin validation. Rate limiting is tested against a fully
 * isolated Express app (not the shared, cached src/app.js used by
 * every other integration-style test file), using the exact same
 * handler-construction logic production code uses — see
 * rateLimiter.middleware.js for why the real limiters skip enforcement
 * under NODE_ENV=test.
 */

describe('rate limiting — real blocking behavior, in isolation', () => {
  it('allows requests up to the limit, then blocks with a standard-envelope 429', async () => {
    const app = express();
    app.use((req, res, next) => {
      req.requestId = 'test-req-id';
      next();
    });
    app.use(
      rateLimit({
        windowMs: 60000,
        max: 3,
        standardHeaders: true,
        legacyHeaders: false,
        handler: makeEnvelopeHandler('Too many requests. Please try again later.'),
      }),
    );
    app.get('/test', (req, res) => res.json({ ok: true }));
    const server = app.listen(0);
    const port = server.address().port;
    const base = `http://localhost:${port}`;

    try {
      for (let i = 0; i < 3; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        const res = await fetch(`${base}/test`);
        assert.equal(res.status, 200);
      }

      const blockedRes = await fetch(`${base}/test`);
      const blockedBody = await blockedRes.json();

      assert.equal(blockedRes.status, 429);
      assert.equal(blockedBody.success, false);
      assert.equal(blockedBody.error.code, 'RATE_LIMITED');
      assert.equal(blockedBody.meta.requestId, 'test-req-id');
      assert.match(blockedBody.error.message, /Too many requests/);
      assert.notEqual(blockedRes.headers.get('ratelimit-limit'), null);
      assert.equal(blockedRes.headers.get('x-ratelimit-limit'), null);
    } finally {
      server.close();
    }
  });
});

describe('isOriginAllowed — CORS origin validation', () => {
  it('allows an origin present in the allowed list', () => {
    assert.equal(isOriginAllowed('https://a.com', ['https://a.com', 'https://b.com']), true);
  });

  it('allows a second configured origin (multi-origin support)', () => {
    assert.equal(isOriginAllowed('https://b.com', ['https://a.com', 'https://b.com']), true);
  });

  it('rejects an origin not in the allowed list', () => {
    assert.equal(isOriginAllowed('https://evil.com', ['https://a.com', 'https://b.com']), false);
  });

  it('allows a request with no Origin header at all (non-browser clients)', () => {
    assert.equal(isOriginAllowed(undefined, ['https://a.com']), true);
  });

  it('rejects a substring/partial match — must be an exact origin match', () => {
    assert.equal(isOriginAllowed('https://a.com.evil.com', ['https://a.com']), false);
  });
});
