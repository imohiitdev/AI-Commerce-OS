import {
  createUser,
  findByEmail,
  findByEmailWithPassword,
  findByIdWithPassword,
  updatePasswordHash,
} from './auth.repository.js';
import { hashPassword, comparePassword, needsRehash } from './password.service.js';
import { generateAccessToken } from './jwt.service.js';
import { startSession, continueSession, endSession, endAllSessions } from './session.service.js';
import { toUserProfileDto } from './auth.types.js';
import { ApiError, AuthError } from '../../utils/ApiError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { eventBus } from '../../events/eventBus.service.js';
import { DOMAIN_EVENTS } from '../../events/eventBus.types.js';

export async function register({ email, password, name, deviceInfo = null }) {
  const existing = await findByEmail(email);
  if (existing) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.EMAIL_ALREADY_EXISTS,
      'An account with this email already exists.',
    );
  }

  const passwordHash = await hashPassword(password);
  const userDoc = await createUser({ email, passwordHash, name });

  const accessToken = generateAccessToken({ userId: userDoc._id.toString(), role: userDoc.role });
  const { token: refreshToken } = await startSession({
    userId: userDoc._id.toString(),
    deviceInfo,
  });

  // Additive only: publishes a domain event for the Notification
  // Platform (and any future subscriber) to react to. eventBus.publish
  // never rejects by design, but .catch() is kept as defense in depth
  // so registration itself could never be affected even in an
  // unforeseen edge case.
  eventBus
    .publish(DOMAIN_EVENTS.USER_REGISTERED, {
      userId: userDoc._id.toString(),
      email: userDoc.email,
      name: userDoc.name,
    })
    .catch(() => {});

  return { user: toUserProfileDto(userDoc), accessToken, refreshToken };
}

export async function login({ email, password, deviceInfo = null }) {
  const userDoc = await findByEmailWithPassword(email);

  if (!userDoc) {
    throw new AuthError('Invalid email or password.', ERROR_CODES.INVALID_CREDENTIALS);
  }

  if (!userDoc.isActive) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      ERROR_CODES.ACCOUNT_DEACTIVATED,
      'This account has been deactivated.',
    );
  }

  const passwordMatches = await comparePassword(password, userDoc.passwordHash);
  if (!passwordMatches) {
    throw new AuthError('Invalid email or password.', ERROR_CODES.INVALID_CREDENTIALS);
  }

  if (needsRehash(userDoc.passwordHash)) {
    const upgradedHash = await hashPassword(password);
    await updatePasswordHash(userDoc._id.toString(), upgradedHash);
  }

  const accessToken = generateAccessToken({ userId: userDoc._id.toString(), role: userDoc.role });
  const { token: refreshToken } = await startSession({
    userId: userDoc._id.toString(),
    deviceInfo,
  });

  return { user: toUserProfileDto(userDoc), accessToken, refreshToken };
}

export async function refresh(refreshToken, { deviceInfo = null } = {}) {
  const rotated = await continueSession(refreshToken, { deviceInfo });

  const userDoc = await findByIdWithPassword(rotated.userId);
  if (!userDoc || !userDoc.isActive) {
    await endAllSessions(rotated.userId);
    throw new AuthError('Account is no longer active.', ERROR_CODES.UNAUTHORIZED);
  }

  const accessToken = generateAccessToken({ userId: userDoc._id.toString(), role: userDoc.role });

  return { accessToken, refreshToken: rotated.token };
}

export async function logout(refreshToken) {
  await endSession(refreshToken);
}

export async function logoutAll(userId) {
  return endAllSessions(userId);
}

export async function changePassword({ userId, currentPassword, newPassword }) {
  const userDoc = await findByIdWithPassword(userId);
  if (!userDoc) {
    throw new AuthError('Account not found.', ERROR_CODES.UNAUTHORIZED);
  }

  const currentMatches = await comparePassword(currentPassword, userDoc.passwordHash);
  if (!currentMatches) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.INVALID_CURRENT_PASSWORD,
      'Current password is incorrect.',
    );
  }

  const newHash = await hashPassword(newPassword);
  await updatePasswordHash(userId, newHash);
  await endAllSessions(userId);
}

export default {
  register,
  login,
  refresh,
  logout,
  logoutAll,
  changePassword,
};
