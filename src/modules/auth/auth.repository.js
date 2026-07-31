import { User } from './user.model.js';

export async function createUser({ email, passwordHash, name }) {
  return User.create({ email, passwordHash, name });
}

export async function findByEmailWithPassword(email) {
  return User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
}

export async function findByEmail(email) {
  return User.findOne({ email: email.toLowerCase() });
}

export async function findById(userId) {
  return User.findById(userId);
}

export async function findByIdWithPassword(userId) {
  return User.findById(userId).select('+passwordHash');
}

export async function updatePasswordHash(userId, newPasswordHash) {
  return User.findByIdAndUpdate(userId, { passwordHash: newPasswordHash }, { new: true });
}

export async function markEmailVerified(userId) {
  return User.findByIdAndUpdate(
    userId,
    {
      emailVerified: true,
      emailVerificationTokenHash: null,
      emailVerificationTokenExpiresAt: null,
    },
    { new: true },
  );
}

export async function setEmailVerificationToken(userId, tokenHash, expiresAt) {
  return User.findByIdAndUpdate(
    userId,
    { emailVerificationTokenHash: tokenHash, emailVerificationTokenExpiresAt: expiresAt },
    { new: true },
  );
}

export async function findByEmailVerificationTokenHash(tokenHash) {
  return User.findOne({ emailVerificationTokenHash: tokenHash }).select(
    '+emailVerificationTokenHash',
  );
}

export async function setActiveStatus(userId, isActive) {
  return User.findByIdAndUpdate(userId, { isActive }, { new: true });
}

export async function setPasswordResetToken(userId, tokenHash, expiresAt) {
  return User.findByIdAndUpdate(
    userId,
    { passwordResetTokenHash: tokenHash, passwordResetTokenExpiresAt: expiresAt },
    { new: true },
  );
}

export async function findByPasswordResetTokenHash(tokenHash) {
  return User.findOne({ passwordResetTokenHash: tokenHash }).select('+passwordResetTokenHash');
}

export async function resetPasswordAndClearToken(userId, newPasswordHash) {
  return User.findByIdAndUpdate(
    userId,
    {
      passwordHash: newPasswordHash,
      passwordResetTokenHash: null,
      passwordResetTokenExpiresAt: null,
    },
    { new: true },
  );
}

export default {
  createUser,
  findByEmailWithPassword,
  findByEmail,
  findById,
  findByIdWithPassword,
  updatePasswordHash,
  markEmailVerified,
  setEmailVerificationToken,
  findByEmailVerificationTokenHash,
  setActiveStatus,
  setPasswordResetToken,
  findByPasswordResetTokenHash,
  resetPasswordAndClearToken,
};
