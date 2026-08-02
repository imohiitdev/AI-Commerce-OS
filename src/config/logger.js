import winston from 'winston';
import { config } from './env.js';
import { getRequestId } from '../utils/requestContext.js';

const { combine, timestamp, printf, colorize, errors, json } = winston.format;

// Sprint 10 fix: automatically injects requestId into every log entry
// from the current async context — see utils/requestContext.js for the
// full explanation. Only fills it in if not already explicitly set on
// the log call (info.requestId), so nothing here can override an
// intentional explicit value. Runs first in both format chains.
const injectRequestId = winston.format((info) => {
  if (!info.requestId) {
    const requestId = getRequestId();
    if (requestId) {
      // eslint-disable-next-line no-param-reassign
      info.requestId = requestId;
    }
  }
  return info;
});

const consoleFormat = combine(
  colorize(),
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  errors({ stack: true }),
  printf(({ level, message, timestamp: ts, requestId, ...meta }) => {
    const metaString = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    const reqIdString = requestId ? ` [${requestId}]` : '';
    return `${ts} ${level}${reqIdString}: ${message}${metaString}`;
  }),
);

const fileFormat = combine(timestamp(), errors({ stack: true }), json());

export const logger = winston.createLogger({
  level: config.logging.level,
  // Applied ONCE here, not duplicated per-transport: Winston composes
  // this logger-level format first, then each transport's own format
  // runs on top of the result. This means EVERY transport — including
  // any added later, with no changes needed — automatically gets
  // requestId injected. The original per-transport duplication this
  // replaced was found to be fragile during testing: a new transport
  // without its own copy of the injection step would have silently
  // lost correlation IDs.
  format: injectRequestId(),
  transports: [
    new winston.transports.Console({ format: consoleFormat }),
    new winston.transports.File({
      filename: 'src/logs/error.log',
      level: 'error',
      format: fileFormat,
    }),
    new winston.transports.File({ filename: 'src/logs/combined.log', format: fileFormat }),
  ],
  exitOnError: false,
});

if (config.isTest) {
  logger.transports.forEach((transport) => {
    // eslint-disable-next-line no-param-reassign
    transport.silent = true;
  });
}

export default logger;
