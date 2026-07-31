import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ERROR_CODES } from '../constants/errorCodes.js';

export class ApiError extends Error {
  constructor(statusCode, errorCode, message, details = undefined) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends ApiError {
  constructor(details, message = 'One or more fields are invalid.') {
    super(HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, message, details);
  }
}

export class NotFoundError extends ApiError {
  constructor(message = 'Resource not found.', errorCode = ERROR_CODES.NOT_FOUND) {
    super(HTTP_STATUS.NOT_FOUND, errorCode, message);
  }
}

export class AuthError extends ApiError {
  constructor(message = 'Authentication failed.', errorCode = ERROR_CODES.UNAUTHORIZED) {
    super(HTTP_STATUS.UNAUTHORIZED, errorCode, message);
  }
}

export class ForbiddenError extends ApiError {
  constructor(message = 'You are not permitted to perform this action.') {
    super(HTTP_STATUS.FORBIDDEN, ERROR_CODES.FORBIDDEN, message);
  }
}

export class BusinessRuleError extends ApiError {
  constructor(errorCode, message, statusCode = HTTP_STATUS.CONFLICT) {
    super(statusCode, errorCode, message);
  }
}

export class ExternalServiceError extends ApiError {
  constructor(
    message = 'An external service is temporarily unavailable.',
    errorCode = ERROR_CODES.AI_SERVICE_UNAVAILABLE,
  ) {
    super(HTTP_STATUS.SERVICE_UNAVAILABLE, errorCode, message);
  }
}

export default ApiError;
