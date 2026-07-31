import crypto from 'crypto';
import { Session } from './session.model.js';
import { generateRefreshToken, verifyRefreshToken } from './jwt.service.js';
import { AuthError } from '../../utils/ApiError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function issueRefreshToken({ userId, deviceInfo = null }) {
  const { token } = generateRefreshToken({ userId });
  const { exp } = verifyRefreshToken(token);
  const expiresAt = new Date(exp * 1000);

  await Session.create({
    userId,
    tokenHash: hashToken(token),
    expiresAt,
    deviceInfo,
  });

  return { token, expiresAt };
}

export async function rotateRefreshToken(presentedToken, { deviceInfo = null } = {}) {
  const payload = verifyRefreshToken(presentedToken);
  const presentedHash = hashToken(presentedToken);

  const session = await Session.findOne({ tokenHash: presentedHash });

  if (!session) {
    throw new AuthError('Refresh token is not recognized.', ERROR_CODES.INVALID_REFRESH_TOKEN);
  }

  if (session.userId.toString() !== payload.sub) {
    throw new AuthError('Refresh token is not recognized.', ERROR_CODES.INVALID_REFRESH_TOKEN);
  }

  if (session.revoked) {
    await Session.updateMany({ userId: session.userId, revoked: false }, { revoked: true });
    throw new AuthError(
      'Refresh token has been revoked. All sessions for this account have been logged out as a precaution.',
      ERROR_CODES.REFRESH_TOKEN_REVOKED,
    );
  }

  session.revoked = true;
  await session.save();

  const { token, expiresAt } = await issueRefreshToken({
    userId: session.userId.toString(),
    deviceInfo,
  });

  return { userId: session.userId.toString(), token, expiresAt };
}

export async function revokeByToken(token) {
  await Session.updateOne({ tokenHash: hashToken(token) }, { revoked: true });
}

export async function revokeAllForUser(userId) {
  await Session.updateMany({ userId, revoked: false }, { revoked: true });
}

export default {
  hashToken,
  issueRefreshToken,
  rotateRefreshToken,
  revokeByToken,
  revokeAllForUser,
};
