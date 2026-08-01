import crypto from 'crypto';
import {
  findByEmail,
  setPasswordResetToken,
  findByPasswordResetTokenHash,
  resetPasswordAndClearToken,
} from './auth.repository.js';
import { hashToken } from './refreshToken.service.js';
import { hashPassword } from './password.service.js';
import { endAllSessions } from './session.service.js';
import { ApiError } from '../../utils/ApiError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { eventBus } from '../../events/eventBus.service.js';
import { DOMAIN_EVENTS } from '../../events/eventBus.types.js';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

export async function initiatePasswordReset(email) {
  const user = await findByEmail(email);

  if (!user || !user.isActive) {
    return null;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

  await setPasswordResetToken(user._id.toString(), hashToken(rawToken), expiresAt);

  // Additive only — see auth.service.js's register() for the same
  // pattern and reasoning.
  eventBus
    .publish(DOMAIN_EVENTS.PASSWORD_RESET_REQUESTED, {
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      resetUrl: `${process.env.CORS_ORIGIN}/reset-password?token=${rawToken}`,
    })
    .catch(() => {});

  return { token: rawToken, expiresAt };
}

export async function resetPassword(rawToken, newPassword) {
  if (typeof rawToken !== 'string' || rawToken.length === 0) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.INVALID_OR_EXPIRED_TOKEN,
      'Reset token is invalid or has expired.',
    );
  }

  const tokenHash = hashToken(rawToken);
  const user = await findByPasswordResetTokenHash(tokenHash);

  if (!user || !user.passwordResetTokenExpiresAt || user.passwordResetTokenExpiresAt < new Date()) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.INVALID_OR_EXPIRED_TOKEN,
      'Reset token is invalid or has expired.',
    );
  }

  const newHash = await hashPassword(newPassword);
  const userId = user._id.toString();

  await resetPasswordAndClearToken(userId, newHash);
  await endAllSessions(userId);
}

export default {
  initiatePasswordReset,
  resetPassword,
};
