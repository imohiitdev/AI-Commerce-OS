/**
 * gracefulShutdown.js
 *
 * The shutdown state machine, extracted from server.js so it can be
 * tested directly with injected, controllable dependencies — the same
 * extraction pattern already applied 3 times this sprint
 * (isOriginAllowed, makeEnvelopeHandler, createCacheProvider), for the
 * same reason: server.js's real dependencies (a real HTTP server, a
 * real MongoDB connection) can't be meaningfully controlled from a
 * test. In particular, connectDatabase() already calls process.exit(1)
 * on a failed connection with a 5-second timeout — spawning a real
 * server.js process with an unreachable database to test the FORCED
 * shutdown timeout path would fail at startup, before shutdown logic
 * is ever reached. Here, a deliberately slow fake cleanup function can
 * exercise that path directly and quickly.
 *
 * exit is itself injectable specifically so tests never call the real
 * process.exit — doing so would kill the test runner.
 */

/**
 * @param {Object} deps
 * @param {function(): Promise<void>} deps.closeServer
 * @param {function(): Promise<void>} deps.cleanup - e.g. disconnecting the database
 * @param {function(): void} deps.markShuttingDown
 * @param {number} deps.timeoutMs
 * @param {Object} deps.logger
 * @param {function(number): void} [deps.exit]
 * @returns {{ shutdown: function(string): Promise<void>, isShuttingDown: function(): boolean }}
 */
export function createGracefulShutdown({
  closeServer,
  cleanup,
  markShuttingDown,
  timeoutMs,
  logger,
  exit = process.exit,
}) {
  let shuttingDown = false;

  async function shutdown(reason) {
    if (shuttingDown) {
      logger.warn(`Shutdown already in progress; ignoring duplicate trigger (${reason}).`);
      return;
    }
    shuttingDown = true;
    markShuttingDown();

    logger.info(`${reason} received. Shutting down gracefully...`);

    const forceExitTimer = setTimeout(() => {
      logger.error('Forced shutdown after timeout — graceful cleanup did not complete in time.');
      exit(1);
    }, timeoutMs);
    forceExitTimer.unref();

    try {
      await closeServer();
      logger.info('HTTP server closed.');
      await cleanup();
      clearTimeout(forceExitTimer);
      logger.info('Graceful shutdown complete.');
      exit(0);
    } catch (err) {
      clearTimeout(forceExitTimer);
      logger.error('Error during graceful shutdown.', { error: err.message });
      exit(1);
    }
  }

  return {
    shutdown,
    isShuttingDown: () => shuttingDown,
  };
}

export default createGracefulShutdown;
