import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import bcryptLib from 'bcrypt';

import {
  hashPassword,
  comparePassword,
  needsRehash,
  validatePasswordStrength,
} from '../../../src/modules/auth/password.service.js';
import {
  generateAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../../../src/modules/auth/jwt.service.js';
import { toUserProfileDto, ROLES } from '../../../src/modules/auth/auth.types.js';
import { hashToken } from '../../../src/modules/auth/refreshToken.service.js';
import { User } from '../../../src/modules/auth/user.model.js';
import { Session } from '../../../src/modules/auth/session.model.js';
import * as authService from '../../../src/modules/auth/auth.service.js';
import * as emailVerificationService from '../../../src/modules/auth/emailVerification.service.js';
import * as forgotPasswordService from '../../../src/modules/auth/forgotPassword.service.js';

/**
 * auth.test.js
 *
 * Formal, permanent test suite for the Authentication module, superseding
 * every ad hoc debug script written during this sprint. Organized in
 * three tiers, per BEB Section 10:
 *
 *   1. Pure unit tests — no mocking needed (password/JWT services, DTOs).
 *   2. Mocked-DB tests — Mongoose model statics mocked via node:test's
 *      built-in `t.mock.method`, which auto-restores after each test.
 *   3. Security-critical scenario tests — reuse detection, anti-
 *      enumeration, cross-type token confusion.
 */

// ============================================================
// Tier 1: Password Service (no mocking needed)
// ============================================================
describe('password.service', () => {
  it('hashes and verifies a correct password', async () => {
    const hash = await hashPassword('correctPassword123');
    assert.equal(await comparePassword('correctPassword123', hash), true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await hashPassword('correctPassword123');
    assert.equal(await comparePassword('wrongPassword', hash), false);
  });

  it('never throws on missing hash or plaintext — fails closed instead', async () => {
    assert.equal(await comparePassword('x', undefined), false);
    assert.equal(await comparePassword(undefined, 'x'), false);
  });

  it('rejects hashing an empty or undefined password', async () => {
    await assert.rejects(() => hashPassword(''));
    await assert.rejects(() => hashPassword(undefined));
  });

  it('detects a hash created with a weaker cost factor as needing rehash', async () => {
    const weakHash = await bcryptLib.hash('somePassword123', 8);
    assert.equal(needsRehash(weakHash), true);
  });

  it('does not flag a current-cost-factor hash as needing rehash', async () => {
    const hash = await hashPassword('somePassword123');
    assert.equal(needsRehash(hash), false);
  });

  it('validates password strength against the policy', () => {
    assert.equal(validatePasswordStrength('short1').isValid, false);
    assert.equal(validatePasswordStrength('alllettersnonumber').isValid, false);
    assert.equal(validatePasswordStrength('12345678').isValid, false);
    assert.equal(validatePasswordStrength('validPass123').isValid, true);
  });
});

// ============================================================
// Tier 1: JWT Service (no mocking needed)
// ============================================================
describe('jwt.service', () => {
  it('generates and verifies a valid access token', () => {
    const token = generateAccessToken({ userId: 'u1', role: ROLES.CUSTOMER });
    const payload = verifyAccessToken(token);
    assert.equal(payload.sub, 'u1');
    assert.equal(payload.role, ROLES.CUSTOMER);
  });

  it('generates and verifies a valid refresh token', () => {
    const { token, jti } = generateRefreshToken({ userId: 'u1' });
    const payload = verifyRefreshToken(token);
    assert.equal(payload.sub, 'u1');
    assert.equal(payload.jti, jti);
  });

  it('rejects a refresh token presented as an access token (type confusion)', () => {
    const { token } = generateRefreshToken({ userId: 'u1' });
    assert.throws(() => verifyAccessToken(token), /Token is invalid/);
  });

  it('rejects an access token presented as a refresh token (type confusion)', () => {
    const token = generateAccessToken({ userId: 'u1', role: ROLES.CUSTOMER });
    assert.throws(() => verifyRefreshToken(token));
  });

  it('rejects a tampered token', () => {
    const token = generateAccessToken({ userId: 'u1', role: ROLES.CUSTOMER });
    const tampered = `${token.slice(0, -5)}XXXXX`;
    assert.throws(() => verifyAccessToken(tampered));
  });

  it('rejects malformed/empty/null tokens without crashing', () => {
    for (const bad of ['', 'not-a-jwt', null, undefined]) {
      assert.throws(() => verifyAccessToken(bad));
    }
  });
});

// ============================================================
// Tier 1: auth.types DTO mapping
// ============================================================
describe('auth.types.toUserProfileDto', () => {
  it('never includes passwordHash regardless of input shape', () => {
    const fakeDoc = {
      _id: { toString: () => 'id123' },
      email: 'x@example.com',
      name: 'X',
      role: ROLES.CUSTOMER,
      emailVerified: false,
      isActive: true,
      createdAt: new Date(),
      passwordHash: 'SHOULD-NEVER-APPEAR',
    };
    const dto = toUserProfileDto(fakeDoc);
    assert.equal('passwordHash' in dto, false);
  });
});

// ============================================================
// Tier 2/3: Mocked-DB scenario tests
// ============================================================
function fakeUserQuery(result, selectableFields = {}) {
  const selected = { ...selectableFields };
  const query = {
    select(field) {
      if (field === '+passwordHash') selected.passwordHash = result?.passwordHash;
      return query;
    },
    then(resolve, reject) {
      Promise.resolve(result ? { ...result, ...selected } : null).then(resolve, reject);
    },
  };
  return query;
}

describe('auth.service (mocked User/Session)', () => {
  it('login rejects an incorrect password with INVALID_CREDENTIALS', async (t) => {
    const hash = await hashPassword('correctPass123');
    const fakeUser = {
      _id: { toString: () => 'user-1' },
      email: 'login-test@example.com',
      passwordHash: hash,
      role: ROLES.CUSTOMER,
      isActive: true,
      emailVerified: false,
      createdAt: new Date(),
    };
    t.mock.method(User, 'findOne', () => fakeUserQuery(fakeUser));

    await assert.rejects(
      () =>
        authService.login({
          email: 'login-test@example.com',
          password: 'wrongPassword',
        }),
      (err) => err.errorCode === 'INVALID_CREDENTIALS',
    );
  });

  it('login rejects a deactivated account with ACCOUNT_DEACTIVATED', async (t) => {
    const hash = await hashPassword('correctPass123');
    const fakeUser = {
      _id: { toString: () => 'user-2' },
      email: 'deactivated@example.com',
      passwordHash: hash,
      role: ROLES.CUSTOMER,
      isActive: false,
      emailVerified: false,
      createdAt: new Date(),
    };
    t.mock.method(User, 'findOne', () => fakeUserQuery(fakeUser));

    await assert.rejects(
      () =>
        authService.login({
          email: 'deactivated@example.com',
          password: 'correctPass123',
        }),
      (err) => err.errorCode === 'ACCOUNT_DEACTIVATED',
    );
  });

  it('register rejects a duplicate email with EMAIL_ALREADY_EXISTS', async (t) => {
    const existingUser = {
      _id: { toString: () => 'user-3' },
      email: 'dup@example.com',
    };
    t.mock.method(User, 'findOne', () => fakeUserQuery(existingUser));

    await assert.rejects(
      () =>
        authService.register({
          email: 'dup@example.com',
          password: 'somePass123',
          name: 'Dup',
        }),
      (err) => err.errorCode === 'EMAIL_ALREADY_EXISTS',
    );
  });

  it('changePassword rejects a wrong current password with INVALID_CURRENT_PASSWORD (the exact bug caught and fixed this sprint)', async (t) => {
    const hash = await hashPassword('actualCurrentPass123');
    const fakeUser = {
      _id: { toString: () => 'user-4' },
      passwordHash: hash,
      role: ROLES.CUSTOMER,
    };
    t.mock.method(User, 'findById', () => fakeUserQuery(fakeUser));

    await assert.rejects(
      () =>
        authService.changePassword({
          userId: 'user-4',
          currentPassword: 'totallyWrongPassword',
          newPassword: 'newPass456',
        }),
      (err) => err.errorCode === 'INVALID_CURRENT_PASSWORD' && err.statusCode === 400,
    );
  });
});

describe('refresh token rotation and reuse detection (mocked Session)', () => {
  it('detects reuse of an already-rotated-out refresh token and revokes the session family', async (t) => {
    const { generateRefreshToken: genRT } =
      await import('../../../src/modules/auth/jwt.service.js');
    const { token } = genRT({ userId: 'user-5' });
    const alreadyRevokedSession = {
      _id: 'sess-1',
      userId: 'user-5',
      tokenHash: hashToken(token),
      revoked: true, // simulates a token that was already rotated out
    };

    t.mock.method(Session, 'findOne', () => ({
      then(resolve) {
        resolve(alreadyRevokedSession);
      },
    }));
    const updateManyMock = t.mock.method(Session, 'updateMany', async () => {});

    const { rotateRefreshToken } =
      await import('../../../src/modules/auth/refreshToken.service.js');

    await assert.rejects(
      () => rotateRefreshToken(token),
      (err) => err.errorCode === 'REFRESH_TOKEN_REVOKED',
    );

    assert.equal(updateManyMock.mock.callCount(), 1);
    const [callArgs] = updateManyMock.mock.calls[0].arguments;
    assert.equal(callArgs.userId, 'user-5');
  });
});

describe('forgotPassword.service anti-enumeration', () => {
  it('returns null for a nonexistent email without throwing', async (t) => {
    t.mock.method(User, 'findOne', () => fakeUserQuery(null));
    const result = await forgotPasswordService.initiatePasswordReset('nobody@example.com');
    assert.equal(result, null);
  });

  it('returns null for a deactivated account (same anti-enumeration reasoning)', async (t) => {
    const deactivated = { _id: { toString: () => 'u6' }, isActive: false };
    t.mock.method(User, 'findOne', () => fakeUserQuery(deactivated));
    const result = await forgotPasswordService.initiatePasswordReset('deactivated@example.com');
    assert.equal(result, null);
  });
});

describe('emailVerification.service', () => {
  it('rejects an already-verified user attempting to re-initiate', async (t) => {
    const verifiedUser = { _id: { toString: () => 'u7' }, emailVerified: true };
    t.mock.method(User, 'findById', () => fakeUserQuery(verifiedUser));

    await assert.rejects(
      () => emailVerificationService.initiateEmailVerification('u7'),
      (err) => err.errorCode === 'ALREADY_VERIFIED',
    );
  });

  it('rejects verification for a nonexistent user', async (t) => {
    t.mock.method(User, 'findById', () => fakeUserQuery(null));

    await assert.rejects(
      () => emailVerificationService.initiateEmailVerification('does-not-exist'),
      (err) => err.constructor.name === 'NotFoundError',
    );
  });
});
