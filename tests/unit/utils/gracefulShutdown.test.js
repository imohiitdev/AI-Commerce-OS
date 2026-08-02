import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { createGracefulShutdown } from '../../../src/utils/gracefulShutdown.js';

/**
 * gracefulShutdown.test.js
 *
 * Formal, permanent test suite for Feature 5's extracted shutdown
 * state machine. Tested entirely through injected, controllable fake
 * dependencies — including a deliberately never-resolving cleanup
 * function to exercise the forced-timeout path quickly and
 * deterministically, and an injectable `exit` so no test ever calls
 * the real process.exit (which would kill the test runner).
 */

function fakeLogger() {
  const logs = [];
  return {
    logs,
    info: (message, detail) => logs.push(['info', message, detail]),
    warn: (message, detail) => logs.push(['warn', message, detail]),
    error: (message, detail) => logs.push(['error', message, detail]),
  };
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('createGracefulShutdown — normal path', () => {
  it('marks shutting-down, closes the server, runs cleanup, and exits 0, in that order', async () => {
    const callOrder = [];
    const logger = fakeLogger();
    let exitCode = null;

    const { shutdown } = createGracefulShutdown({
      closeServer: async () => {
        callOrder.push('closeServer');
      },
      cleanup: async () => {
        callOrder.push('cleanup');
      },
      markShuttingDown: () => {
        callOrder.push('markShuttingDown');
      },
      timeoutMs: 5000,
      logger,
      exit: (code) => {
        exitCode = code;
      },
    });

    await shutdown('SIGTERM');

    assert.deepEqual(callOrder, ['markShuttingDown', 'closeServer', 'cleanup']);
    assert.equal(exitCode, 0);
  });
});

describe('createGracefulShutdown — idempotency', () => {
  it('ignores a second concurrent trigger rather than double-processing it', async () => {
    let closeServerCallCount = 0;
    let exitCallCount = 0;
    const logger = fakeLogger();

    const { shutdown } = createGracefulShutdown({
      closeServer: async () => {
        closeServerCallCount += 1;
        await delay(20);
      },
      cleanup: async () => {},
      markShuttingDown: () => {},
      timeoutMs: 5000,
      logger,
      exit: () => {
        exitCallCount += 1;
      },
    });

    await Promise.all([shutdown('SIGTERM'), shutdown('SIGINT')]);

    assert.equal(closeServerCallCount, 1);
    assert.equal(exitCallCount, 1);
    assert.ok(
      logger.logs.some(([level, msg]) => level === 'warn' && msg.includes('already in progress')),
    );
  });
});

describe('createGracefulShutdown — forced timeout', () => {
  it('force-exits with code 1 if cleanup never resolves', async () => {
    let exitCode = null;
    const logger = fakeLogger();

    const { shutdown } = createGracefulShutdown({
      closeServer: async () => {},
      cleanup: () => new Promise(() => {}), // deliberately never resolves
      markShuttingDown: () => {},
      timeoutMs: 50,
      logger,
      exit: (code) => {
        exitCode = code;
      },
    });

    shutdown('SIGTERM'); // deliberately not awaited — it hangs on cleanup
    await delay(150);

    assert.equal(exitCode, 1);
    assert.ok(
      logger.logs.some(([level, msg]) => level === 'error' && msg.includes('Forced shutdown')),
    );
  });
});

describe('createGracefulShutdown — error during cleanup', () => {
  it('catches an error thrown during cleanup, logs it, and still exits (never hangs)', async () => {
    let exitCode = null;
    const logger = fakeLogger();

    const { shutdown } = createGracefulShutdown({
      closeServer: async () => {},
      cleanup: async () => {
        throw new Error('DB disconnect failed');
      },
      markShuttingDown: () => {},
      timeoutMs: 5000,
      logger,
      exit: (code) => {
        exitCode = code;
      },
    });

    await shutdown('SIGTERM');

    assert.equal(exitCode, 1);
    assert.ok(
      logger.logs.some(
        ([level, , detail]) => level === 'error' && detail?.error === 'DB disconnect failed',
      ),
    );
  });
});

describe('createGracefulShutdown — isShuttingDown', () => {
  it('reflects false before, and true immediately once shutdown begins', async () => {
    const logger = fakeLogger();
    const { shutdown, isShuttingDown } = createGracefulShutdown({
      closeServer: async () => {
        await delay(20);
      },
      cleanup: async () => {},
      markShuttingDown: () => {},
      timeoutMs: 5000,
      logger,
      exit: () => {},
    });

    assert.equal(isShuttingDown(), false);
    const pending = shutdown('SIGTERM');
    assert.equal(isShuttingDown(), true);
    await pending;
  });
});
