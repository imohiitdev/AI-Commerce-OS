import winston from 'winston';
import { config } from './env.js';

const { combine, timestamp, printf, colorize, errors, json } = winston.format;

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
