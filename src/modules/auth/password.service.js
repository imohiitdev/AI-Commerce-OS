import bcrypt from 'bcrypt';

const SALT_ROUNDS = 12;

export const PASSWORD_POLICY = Object.freeze({
  minLength: 8,
  requiresLetter: true,
  requiresNumber: true,
});

export async function hashPassword(plainPassword) {
  if (typeof plainPassword !== 'string' || plainPassword.length === 0) {
    throw new TypeError('hashPassword requires a non-empty string.');
  }
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

export async function comparePassword(plainPassword, passwordHash) {
  if (!plainPassword || !passwordHash) {
    return false;
  }
  return bcrypt.compare(plainPassword, passwordHash);
}

export function needsRehash(passwordHash) {
  try {
    const hashRounds = bcrypt.getRounds(passwordHash);
    return hashRounds < SALT_ROUNDS;
  } catch {
    return true;
  }
}

export function validatePasswordStrength(password) {
  const errors = [];

  if (typeof password !== 'string' || password.length < PASSWORD_POLICY.minLength) {
    errors.push(`Password must be at least ${PASSWORD_POLICY.minLength} characters.`);
  }
  if (PASSWORD_POLICY.requiresLetter && !/[A-Za-z]/.test(password || '')) {
    errors.push('Password must contain at least one letter.');
  }
  if (PASSWORD_POLICY.requiresNumber && !/[0-9]/.test(password || '')) {
    errors.push('Password must contain at least one number.');
  }

  return { isValid: errors.length === 0, errors };
}

export default {
  PASSWORD_POLICY,
  hashPassword,
  comparePassword,
  needsRehash,
  validatePasswordStrength,
};
