import app from './src/app.js';
import { config } from './src/config/env.js';
import { connectDatabase, disconnectDatabase } from './src/config/db.js';
import { logger } from './src/config/logger.js';
import { markShuttingDown } from './src/utils/appState.js';
import { createGracefulShutdown } from './src/utils/gracefulShutdown.js';

/**
 * server.js — Sprint 10 reliability hardening.
 *
 * Real gaps found and fixed here:
 *
 * 1. markShuttingDown() is now actually called at the START of
 *    shutdown (via gracefulShutdown.js) — the "writer" half of the
 *    flag Feature 3's readiness endpoint was deliberately built to
 *    read, with nothing calling it until now. Readiness immediately
 *    starts reporting not-ready the instant shutdown begins, giving an
 *    orchestrator time to stop routing new traffic here while
 *    in-flight requests still drain normally via server.close().
 * 2. The forced-exit timeout now uses config.shutdown.timeoutMs
 *    (Feature 0) instead of a hardcoded magic number.
 * 3. Shutdown is now idempotent — a second signal (or an unhandled
 *    rejection arriving mid-shutdown) is logged and ignored rather
 *    than racing a second concurrent close/exit sequence.
 * 4. server.on('error', ...) is now handled explicitly. Previously, a
 *    bind failure (e.g. EADDRINUSE — the port already in use) had
 *    nothing listening for it: Node's default behavior for an
 *    unhandled 'error' event on an EventEmitter is to throw, producing
 *    a confusing crash rather than a clear, actionable message.
 * 5. unhandledRejection and uncaughtException now both funnel through
 *    the SAME graceful shutdown path, rather than diverging behavior
 *    (previously: log-and-keep-running for rejections, an abrupt
 *    zero-cleanup process.exit(1) for exceptions).
 */

let server;

async function start() {
  await connectDatabase();

  server = app.listen(config.port, () => {
    logger.info(`Server running on port ${config.port} [${config.env}]`);
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      logger.error(
        `Port ${config.port} is already in use. Choose a different PORT or stop the process using it.`,
      );
    } else {
      logger.error('Server failed to start.', { error: error.message });
    }
    process.exit(1);
  });

  const { shutdown } = createGracefulShutdown({
    closeServer: () =>
      new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
    cleanup: disconnectDatabase,
    markShuttingDown,
    timeoutMs: config.shutdown.timeoutMs,
    logger,
  });

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled Promise Rejection.', {
      reason: reason instanceof Error ? reason.message : String(reason),
    });
    shutdown('unhandledRejection');
  });

  process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception.', { error: error.message, stack: error.stack });
    shutdown('uncaughtException');
  });
}

start();
