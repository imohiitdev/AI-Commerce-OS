import { NotFoundError } from '../utils/ApiError.js';
import { ERROR_CODES } from '../constants/errorCodes.js';

export function notFoundMiddleware(req, res, next) {
  next(
    new NotFoundError(
      `Route not found: ${req.method} ${req.originalUrl}`,
      ERROR_CODES.ROUTE_NOT_FOUND,
    ),
  );
}

export default notFoundMiddleware;
