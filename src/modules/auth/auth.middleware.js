import { verifyAccessToken } from './jwt.service.js';
import { AuthError, ForbiddenError } from '../../utils/ApiError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';

export function authenticate(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    throw new AuthError('Authentication is required.', ERROR_CODES.UNAUTHORIZED);
  }

  const token = header.slice('Bearer '.length).trim();
  const payload = verifyAccessToken(token);

  req.user = { id: payload.sub, role: payload.role };
  next();
}

export function requireRole(...allowedRoles) {
  return function roleCheck(req, res, next) {
    if (!req.user) {
      throw new AuthError('Authentication is required.', ERROR_CODES.UNAUTHORIZED);
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new ForbiddenError('You are not permitted to perform this action.');
    }
    next();
  };
}

export default { authenticate, requireRole };
