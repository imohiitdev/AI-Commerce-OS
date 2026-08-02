import rateLimit from 'express-rate-limit';
import { config } from '../config/env.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';

/**
 * rateLimiter.middleware.js
 *
 * Sprint 10 security hardening. Two limiters:
 *   - globalRateLimiter: applied to every route, generous — a basic
 *     abuse/DoS backstop.
 *   - authRateLimiter: applied only to /api/v1/auth (mounted in
 *     app.js, NOT inside auth.routes.js — this keeps rate-limiting
 *     concerns entirely in the infrastructure layer, with zero changes
 *     needed to the completed Auth module itself), much stricter,
 *     specifically defending against credential brute-forcing.
 *
 * Both use express-rate-limit's default in-memory store — correct for
 * a single instance, a known, explicitly flagged limitation for a
 * multi-instance deployment (state isn't shared across processes).
 * This mirrors the same "in-memory now, distributed-ready later"
 * honesty already applied to the cache abstraction planned later this
 * sprint.
 *
 * skip when NODE_ENV=test: ES modules are cached, so every test file
 * that imports src/app.js shares the SAME limiter instance across the
 * entire `npm test` run — without this skip, one test file's rapid
 * HTTP calls could trip the limit for a completely unrelated test file
 * later in the same run. The limiting logic itself is still fully
 * tested — in isolation, via its own dedicated Express app — this skip
 * only affects the shared, cached src/app.js path used by every other
 * test file's integration-style tests.
 *
 * Both use a custom handler so a 429 response matches this project's
 * standard error envelope, not express-rate-limit's default shape.
 */

export function makeEnvelopeHandler(message) {
  return function rateLimitHandler(req, res) {
    res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
      success: false,
      error: {
        code: ERROR_CODES.RATE_LIMITED,
        message,
      },
      meta: {
        requestId: req.requestId,
        timestamp: new Date().toISOString(),
      },
    });
  };
}

export const globalRateLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => config.isTest,
  handler: makeEnvelopeHandler('Too many requests. Please try again later.'),
});

export const authRateLimiter = rateLimit({
  windowMs: config.rateLimit.authWindowMs,
  max: config.rateLimit.authMax,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => config.isTest,
  handler: makeEnvelopeHandler('Too many authentication attempts. Please try again later.'),
});

export default {
  globalRateLimiter,
  authRateLimiter,
  makeEnvelopeHandler,
};
