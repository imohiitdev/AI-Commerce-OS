import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

/**
 * env.test.js
 *
 * Formal, permanent test suite for Sprint 10's hardened environment
 * validation. Since src/config/env.js calls process.exit(1) on
 * invalid configuration, failure scenarios are exercised via a real
 * child process (execFileSync) rather than importing directly, which
 * would kill the test runner itself.
 */

function runWithEnv(envOverrides) {
  const baseEnv = {
    PATH: process.env.PATH,
    NODE_ENV: 'test',
    PORT: '5000',
    MONGO_URI: 'mongodb://127.0.0.1:27017/test',
    JWT_ACCESS_SECRET: 's1',
    JWT_REFRESH_SECRET: 's2',
    CORS_ORIGIN: 'http://localhost:5173',
    ...envOverrides,
  };
  try {
    const stdout = execFileSync(
      'node',
      ['-e', 'import("./src/config/env.js").then(m => console.log(JSON.stringify(m.config)))'],
      { env: baseEnv, encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] },
    );
    return { success: true, config: JSON.parse(stdout.trim().split('\n').pop()) };
  } catch (err) {
    return { success: false, status: err.status, stderr: err.stderr?.toString() || '' };
  }
}

describe('env.js — hardened configuration validation', () => {
  it('loads successfully with correct defaults for a valid minimal config', () => {
    const result = runWithEnv({});
    assert.equal(result.success, true);
    assert.equal(result.config.port, 5000);
    assert.equal(result.config.jwt.accessExpiry, '15m');
    assert.equal(result.config.jwt.refreshExpiry, '7d');
    assert.equal(result.config.rateLimit.max, 300);
    assert.equal(result.config.rateLimit.authMax, 20);
    assert.equal(result.config.cache.driver, 'memory');
    assert.equal(result.config.cache.defaultTtlSeconds, 60);
    assert.equal(result.config.shutdown.timeoutMs, 10000);
  });

  it('fails fatally when MONGO_URI is missing', () => {
    const result = runWithEnv({ MONGO_URI: '' });
    assert.equal(result.success, false);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /MONGO_URI/);
  });

  it('rejects an invalid MONGO_URI format', () => {
    const result = runWithEnv({ MONGO_URI: 'postgres://localhost/test' });
    assert.equal(result.success, false);
    assert.match(result.stderr, /mongodb:\/\//);
  });

  it('rejects identical access and refresh JWT secrets', () => {
    const result = runWithEnv({
      JWT_ACCESS_SECRET: 'same-secret',
      JWT_REFRESH_SECRET: 'same-secret',
    });
    assert.equal(result.success, false);
    assert.match(result.stderr, /differ from JWT_ACCESS_SECRET/);
  });

  it('allows short JWT secrets in test/development (lenient, does not break existing test ergonomics)', () => {
    const result = runWithEnv({
      NODE_ENV: 'test',
      JWT_ACCESS_SECRET: 's',
      JWT_REFRESH_SECRET: 't',
    });
    assert.equal(result.success, true);
  });

  it('rejects short JWT secrets in production (strict where it matters)', () => {
    const result = runWithEnv({
      NODE_ENV: 'production',
      JWT_ACCESS_SECRET: 'short1',
      JWT_REFRESH_SECRET: 'short2',
      CORS_ORIGIN: 'https://real-domain.com',
    });
    assert.equal(result.success, false);
    assert.match(result.stderr, /32 characters/);
  });

  it('rejects a localhost CORS_ORIGIN in production', () => {
    const longSecret1 = 'a'.repeat(32);
    const longSecret2 = 'b'.repeat(32);
    const result = runWithEnv({
      NODE_ENV: 'production',
      JWT_ACCESS_SECRET: longSecret1,
      JWT_REFRESH_SECRET: longSecret2,
      CORS_ORIGIN: 'http://localhost:5173',
    });
    assert.equal(result.success, false);
    assert.match(result.stderr, /localhost in production/);
  });

  it('allows a localhost CORS_ORIGIN in development', () => {
    const result = runWithEnv({ NODE_ENV: 'development', CORS_ORIGIN: 'http://localhost:5173' });
    assert.equal(result.success, true);
  });

  it('boots successfully with a genuinely valid production configuration', () => {
    const longSecret1 = 'a'.repeat(32);
    const longSecret2 = 'b'.repeat(32);
    const result = runWithEnv({
      NODE_ENV: 'production',
      JWT_ACCESS_SECRET: longSecret1,
      JWT_REFRESH_SECRET: longSecret2,
      CORS_ORIGIN: 'https://real-domain.com',
    });
    assert.equal(result.success, true);
  });

  it('rejects an invalid NODE_ENV value (catches typos)', () => {
    const result = runWithEnv({ NODE_ENV: 'produciton' });
    assert.equal(result.success, false);
  });

  it('rejects a PORT outside the valid range', () => {
    const result = runWithEnv({ PORT: '99999' });
    assert.equal(result.success, false);
  });

  it('parses a comma-separated CORS_ORIGIN into a trimmed array, without changing the original string', () => {
    const result = runWithEnv({ CORS_ORIGIN: 'https://a.com, https://b.com' });
    assert.equal(result.success, true);
    assert.deepEqual(result.config.cors.origins, ['https://a.com', 'https://b.com']);
    assert.equal(result.config.cors.origin, 'https://a.com, https://b.com');
  });
});
