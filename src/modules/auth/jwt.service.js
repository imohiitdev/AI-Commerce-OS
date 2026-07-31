import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { config } from '../../config/env.js';
import { AuthError } from '../../utils/ApiError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { TOKEN_TYPES } from './auth.types.js';

export function generateAccessToken({ userId, role }) {
  return jwt.sign({ sub: userId, role, type: TOKEN_TYPES.ACCESS }, config.jwt.accessSecret, {
    expiresIn: config.jwt.accessExpiry,
  });
}

export function verifyAccessToken(token) {
  const payload = verifyToken(token, config.jwt.accessSecret, ERROR_CODES.UNAUTHORIZED);
  if (payload.type !== TOKEN_TYPES.ACCESS) {
    throw new AuthError('Invalid token type.', ERROR_CODES.UNAUTHORIZED);
  }
  return payload;
}

export function generateRefreshToken({ userId }) {
  const jti = crypto.randomUUID();
  const token = jwt.sign(
    { sub: userId, type: TOKEN_TYPES.REFRESH, jti },
    config.jwt.refreshSecret,
    { expiresIn: config.jwt.refreshExpiry },
  );
  return { token, jti };
}

export function verifyRefreshToken(token) {
  const payload = verifyToken(token, config.jwt.refreshSecret, ERROR_CODES.INVALID_REFRESH_TOKEN);
  if (payload.type !== TOKEN_TYPES.REFRESH) {
    throw new AuthError('Invalid token type.', ERROR_CODES.INVALID_REFRESH_TOKEN);
  }
  return payload;
}

function verifyToken(token, secret, errorCode) {
  if (typeof token !== 'string' || token.length === 0) {
    throw new AuthError('Token is required.', errorCode);
  }
  try {
    return jwt.verify(token, secret);
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new AuthError('Token has expired.', errorCode);
    }
    throw new AuthError('Token is invalid.', errorCode);
  }
}

export default {
  generateAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
};
