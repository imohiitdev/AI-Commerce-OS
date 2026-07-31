import { ApiError } from '../utils/ApiError.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';

// eslint-disable-next-line no-unused-vars
export function errorHandlerMiddleware(err, req, res, next) {
  const isKnownError = err instanceof ApiError;

  const statusCode = isKnownError ? err.statusCode : HTTP_STATUS.INTERNAL_SERVER_ERROR;
  const errorCode = isKnownError ? err.errorCode : ERROR_CODES.INTERNAL_ERROR;
  const message = isKnownError ? err.message : 'An unexpected error occurred.';

  if (isKnownError) {
    logger.warn(message, { requestId: req.requestId, errorCode, statusCode });
  } else {
    logger.error(err.message, { requestId: req.requestId, stack: err.stack });
  }

  const responseBody = {
    success: false,
    error: {
      code: errorCode,
      message,
      ...(isKnownError && err.details ? { details: err.details } : {}),
    },
    meta: {
      requestId: req.requestId,
      timestamp: new Date().toISOString(),
    },
  };

  if (!config.isProduction && !isKnownError) {
    responseBody.error.stack = err.stack;
  }

  res.status(statusCode).json(responseBody);
}

export default errorHandlerMiddleware;
