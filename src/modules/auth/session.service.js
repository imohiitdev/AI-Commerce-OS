import { Session } from './session.model.js';
import {
  issueRefreshToken,
  rotateRefreshToken,
  revokeByToken,
  revokeAllForUser,
} from './refreshToken.service.js';

const MAX_ACTIVE_SESSIONS_PER_USER = 10;

export async function startSession({ userId, deviceInfo = null }) {
  const activeCount = await Session.countDocuments({
    userId,
    revoked: false,
    expiresAt: { $gt: new Date() },
  });

  if (activeCount >= MAX_ACTIVE_SESSIONS_PER_USER) {
    const oldest = await Session.findOne({ userId, revoked: false }).sort({ issuedAt: 1 }).exec();
    if (oldest) {
      oldest.revoked = true;
      await oldest.save();
    }
  }

  return issueRefreshToken({ userId, deviceInfo });
}

export async function continueSession(token, options = {}) {
  return rotateRefreshToken(token, options);
}

export async function endSession(token) {
  return revokeByToken(token);
}

export async function endAllSessions(userId) {
  const activeBefore = await Session.countDocuments({ userId, revoked: false });
  await revokeAllForUser(userId);
  return { revokedCount: activeBefore };
}

export async function listActiveSessions(userId) {
  const sessions = await Session.find({
    userId,
    revoked: false,
    expiresAt: { $gt: new Date() },
  }).sort({ issuedAt: -1 });

  return sessions.map((s) => ({
    id: s._id.toString(),
    deviceInfo: s.deviceInfo,
    issuedAt: s.issuedAt,
    expiresAt: s.expiresAt,
  }));
}

export default {
  startSession,
  continueSession,
  endSession,
  endAllSessions,
  listActiveSessions,
};
