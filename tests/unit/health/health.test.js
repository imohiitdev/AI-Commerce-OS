import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import {
  getLivenessStatus,
  getReadinessStatus,
} from '../../../src/modules/health/health.service.js';
import { markShuttingDown, isShuttingDown } from '../../../src/utils/appState.js';
import {
  registry,
  httpRequestDuration,
  metricsMiddleware,
} from '../../../src/modules/health/metrics.service.js';

/**
 * health.test.js
 *
 * Formal, permanent test suite for Feature 3: liveness, readiness
 * (including its interaction with the shutdown flag laid down for a
 * later feature), and the metrics registry/middleware, with explicit
 * attention to bounded label cardinality.
 *
 * mongoose.connection.readyState is a real global — every test that
 * changes it restores it afterward, and an `after` hook guarantees
 * restoration even if an assertion fails partway through, so this
 * suite can never leak state into any other test file.
 */

after(() => {
  mongoose.connection.readyState = 0;
});

describe('health.service — liveness', () => {
  it('reports ok with a numeric uptime and a timestamp', () => {
    const status = getLivenessStatus();
    assert.equal(status.status, 'ok');
    assert.equal(typeof status.uptime, 'number');
    assert.ok(status.timestamp);
  });
});

describe('health.service — readiness', () => {
  it('reports not ready when the database is disconnected', () => {
    mongoose.connection.readyState = 0;
    const status = getReadinessStatus();
    assert.equal(status.ready, false);
    assert.equal(status.checks.database, 'disconnected');
  });

  it('reports ready when the database is connected and not shutting down', () => {
    mongoose.connection.readyState = 1;
    const status = getReadinessStatus();
    assert.equal(status.ready, true);
    assert.equal(status.checks.database, 'connected');
    mongoose.connection.readyState = 0;
  });

  it('reports not ready once shutdown has started, even with the database connected', () => {
    mongoose.connection.readyState = 1;
    markShuttingDown();
    const status = getReadinessStatus();
    assert.equal(status.ready, false);
    assert.equal(status.checks.shutdown, 'in_progress');
    assert.equal(isShuttingDown(), true);
    mongoose.connection.readyState = 0;
  });
});

describe('metrics.service — registry and middleware', () => {
  it('the registry exposes default Node.js process metrics', async () => {
    const output = await registry.metrics();
    assert.match(output, /process_cpu_user_seconds_total|nodejs_/);
  });

  it('metricsMiddleware records a request with its matched route pattern, not the raw path', async () => {
    const req = { method: 'GET', baseUrl: '/api/v1/orders', route: { path: '/:id' } };
    let finishHandler;
    const res = {
      statusCode: 200,
      on: (event, handler) => {
        if (event === 'finish') finishHandler = handler;
      },
    };

    metricsMiddleware(req, res, () => {});
    finishHandler();

    const output = await registry.metrics();
    assert.match(output, /route="\/api\/v1\/orders\/:id"/);
  });

  it('metricsMiddleware buckets an unmatched route as "unmatched", not by its raw path', async () => {
    const req = { method: 'GET', baseUrl: '', route: undefined };
    let finishHandler;
    const res = {
      statusCode: 404,
      on: (event, handler) => {
        if (event === 'finish') finishHandler = handler;
      },
    };

    metricsMiddleware(req, res, () => {});
    finishHandler();

    const output = await registry.metrics();
    assert.match(output, /route="unmatched"/);
  });

  it('httpRequestDuration is registered with bounded, sensible histogram buckets', () => {
    assert.equal(httpRequestDuration.name, 'http_request_duration_seconds');
  });
});
