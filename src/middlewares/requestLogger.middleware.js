import morgan from 'morgan';
import { logger } from '../config/logger.js';

morgan.token('request-id', (req) => req.requestId || '-');

const morganFormat = ':request-id :method :url :status :res[content-length] - :response-time ms';

export const requestLoggerMiddleware = morgan(morganFormat, {
  stream: {
    write: (message) => logger.info(message.trim()),
  },
});

export default requestLoggerMiddleware;
