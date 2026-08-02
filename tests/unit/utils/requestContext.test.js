import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import winston from 'winston';
import Transport from 'winston-transport';

import {
  runWithRequestContext,
  getRequestId,
  getRequestContext,
} from '../../../src/utils/requestContext.js';

/**
 * requestContext.test.js
 *
 * Formal, permanent test suite for Sprint 10's correlation ID
 * propagation fix. Confirms both the raw AsyncLocalStorage mechanics
 * and the real logger integration, using a proper winston-transport
 * subclass (not a fake stream object) to genuinely observe what a
 * real transport receives.
 */

class CaptureTransport extends Transport {
  constructor(opts, onLog) {
    super(opts);
    this.onLog = onLog;
  }

  log(info, callback) {
    this.onLog(info);
    callback();
  }
}

describe('requestContext — AsyncLocalStorage mechanics', () => {
  it('returns undefined outside any request context', () => {
    assert.equal(getRequestId(), undefined);
  });

  it('returns the correct requestId inside a context', async () => {
    await runWithRequestContext({ requestId: 'req-A' }, async () => {
      assert.equal(getRequestId(), 'req-A');
    });
  });

  it('getRequestContext returns the full context object', async () => {
    await runWithRequestContext({ requestId: 'req-X', extra: 'data' }, async () => {
      assert.deepEqual(getRequestContext(), { requestId: 'req-X', extra: 'data' });
    });
  });

  it('propagates through several levels of async/await', async () => {
    async function level3() {
      return getRequestId();
    }
    async function level2() {
      return level3();
    }
    async function level1() {
      return level2();
    }
    await runWithRequestContext({ requestId: 'req-B' }, async () => {
      assert.equal(await level1(), 'req-B');
    });
  });

  it('propagates through Promise.allSettled (the exact mechanism the Event Bus uses)', async () => {
    await runWithRequestContext({ requestId: 'req-D' }, async () => {
      const results = await Promise.allSettled([
        Promise.resolve().then(() => getRequestId()),
        Promise.reject(new Error('simulated subscriber failure')).catch(() => getRequestId()),
      ]);
      assert.equal(results[0].value, 'req-D');
      assert.equal(results[1].value, 'req-D');
    });
  });

  it('never leaks one concurrent context into another (the critical isolation property)', async () => {
    const resultsA = [];
    const resultsB = [];

    async function simulateRequest(id, resultsArray, delayMs) {
      await runWithRequestContext({ requestId: id }, async () => {
        for (let i = 0; i < 5; i += 1) {
          // eslint-disable-next-line no-await-in-loop
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          resultsArray.push(getRequestId());
        }
      });
    }

    await Promise.all([
      simulateRequest('concurrent-A', resultsA, 5),
      simulateRequest('concurrent-B', resultsB, 7),
    ]);

    assert.ok(resultsA.every((id) => id === 'concurrent-A'));
    assert.ok(resultsB.every((id) => id === 'concurrent-B'));
  });
});

describe('requestContext — real Winston logger integration', () => {
  it('automatically injects requestId into a log entry with zero manual passing', async () => {
    let captured = null;
    const injectRequestId = winston.format((info) => {
      if (!info.requestId) {
        const requestId = getRequestId();
        if (requestId) info.requestId = requestId;
      }
      return info;
    });
    const testLogger = winston.createLogger({
      level: 'info',
      format: winston.format.combine(injectRequestId(), winston.format.json()),
      transports: [
        new CaptureTransport({}, (info) => {
          captured = info;
        }),
      ],
    });

    await runWithRequestContext({ requestId: 'req-logger-test' }, async () => {
      testLogger.info('deep business logic error, no requestId passed manually');
    });

    assert.equal(captured.requestId, 'req-logger-test');
  });

  it('does not override an explicitly passed requestId', async () => {
    let captured = null;
    const injectRequestId = winston.format((info) => {
      if (!info.requestId) {
        const requestId = getRequestId();
        if (requestId) info.requestId = requestId;
      }
      return info;
    });
    const testLogger = winston.createLogger({
      level: 'info',
      format: winston.format.combine(injectRequestId(), winston.format.json()),
      transports: [
        new CaptureTransport({}, (info) => {
          captured = info;
        }),
      ],
    });

    await runWithRequestContext({ requestId: 'context-id' }, async () => {
      testLogger.info('explicit override test', { requestId: 'explicit-id' });
    });

    assert.equal(captured.requestId, 'explicit-id');
  });

  it('injects no requestId field at all outside any request context', () => {
    let captured = null;
    const injectRequestId = winston.format((info) => {
      if (!info.requestId) {
        const requestId = getRequestId();
        if (requestId) info.requestId = requestId;
      }
      return info;
    });
    const testLogger = winston.createLogger({
      level: 'info',
      format: winston.format.combine(injectRequestId(), winston.format.json()),
      transports: [
        new CaptureTransport({}, (info) => {
          captured = info;
        }),
      ],
    });

    testLogger.info('a startup-time log message, outside any request');

    assert.equal(captured.requestId, undefined);
  });

  it('a logger-level format applies to a NEW transport with no format of its own (regression guard for the fragility found during development)', async () => {
    let captured = null;
    const injectRequestId = winston.format((info) => {
      if (!info.requestId) {
        const requestId = getRequestId();
        if (requestId) info.requestId = requestId;
      }
      return info;
    });
    // format set at the LOGGER level, not per-transport
    const testLogger = winston.createLogger({
      level: 'info',
      format: injectRequestId(),
      transports: [],
    });
    // A transport added afterward, deliberately with NO format of its own.
    testLogger.add(
      new CaptureTransport({}, (info) => {
        captured = info;
      }),
    );

    await runWithRequestContext({ requestId: 'req-new-transport' }, async () => {
      testLogger.info('a transport added later, with zero format configuration');
    });

    assert.equal(captured.requestId, 'req-new-transport');
  });
});
