import app from './src/app.js';
import { config } from './src/config/env.js';
import { connectDatabase, disconnectDatabase } from './src/config/db.js';
import { logger } from './src/config/logger.js';

let server;

async function start() {
  await connectDatabase();

  server = app.listen(config.port, () => {
    logger.info(`Server running on port ${config.port} [${config.env}]`);
  });
}

async function shutdown(signal) {
  logger.info(`${signal} received. Shutting down gracefully...`);

  if (server) {
    server.close(async () => {
      logger.info('HTTP server closed.');
      await disconnectDatabase();
      process.exit(0);
    });

    setTimeout(() => {
      logger.error('Forced shutdown after timeout.');
      process.exit(1);
    }, 10000).unref();
  } else {
    process.exit(0);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection.', { reason });
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception.', { error: error.message, stack: error.stack });
  process.exit(1);
});

start();
