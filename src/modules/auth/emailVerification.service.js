import crypto from 'crypto';
import {
  findById,
  setEmailVerificationToken,
  findByEmailVerificationTokenHash,
  markEmailVerified,
} from './auth.repository.js';
import { hashToken } from './refreshToken.service.js';
import { toUserProfileDto } from './auth.types.js';
import { ApiError, NotFoundError } from '../../utils/ApiError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export async function initiateEmailVerification(userId) {
  const user = await findById(userId);
  if (!user) {
    throw new NotFoundError('Account not found.');
  }
  if (user.emailVerified) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.ALREADY_VERIFIED,
      'This email address is already verified.',
    );
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS);

  await setEmailVerificationToken(userId, hashToken(rawToken), expiresAt);

  return { token: rawToken, expiresAt };
}

export async function verifyEmail(rawToken) {
  if (typeof rawToken !== 'string' || rawToken.length === 0) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.INVALID_OR_EXPIRED_TOKEN,
      'Verification token is invalid or has expired.',
    );
  }

  const tokenHash = hashToken(rawToken);
  const user = await findByEmailVerificationTokenHash(tokenHash);

  if (
    !user ||
    !user.emailVerificationTokenExpiresAt ||
    user.emailVerificationTokenExpiresAt < new Date()
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.INVALID_OR_EXPIRED_TOKEN,
      'Verification token is invalid or has expired.',
    );
  }

  const updatedUser = await markEmailVerified(user._id.toString());
  return toUserProfileDto(updatedUser);
}

export default {
  initiateEmailVerification,
  verifyEmail,
};
