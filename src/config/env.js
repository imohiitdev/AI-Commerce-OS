import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

/**
 * env.js — Sprint 10 hardening: real schema validation (type coercion,
 * format checks, cross-field checks) replacing the previous
 * presence-only check. The exported `config` object's shape is fully
 * preserved for every existing consumer (6 files import it) — all
 * additions here are new, additive sections.
 *
 * PRODUCTION-ONLY STRICTNESS, deliberate: JWT secret minimum length and
 * the CORS-not-localhost check are only enforced when
 * NODE_ENV=production. Enforcing them unconditionally would break
 * every test run in this project, which have always used short
 * placeholder secrets (e.g. "s") — correct behavior is to be lenient
 * in development/test and strict where it actually matters.
 */

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGO_URI: z
      .string()
      .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),

    JWT_ACCESS_SECRET: z.string().min(1, 'is required'),
    JWT_REFRESH_SECRET: z.string().min(1, 'is required'),
    JWT_ACCESS_EXPIRY: z
      .string()
      .regex(/^\d+[smhd]$/, 'must look like "15m", "1h", or "7d"')
      .default('15m'),
    JWT_REFRESH_EXPIRY: z
      .string()
      .regex(/^\d+[smhd]$/, 'must look like "15m", "1h", or "7d"')
      .default('7d'),

    CORS_ORIGIN: z.string().default('http://localhost:5173'),

    LOG_LEVEL: z
      .enum(['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly'])
      .default('info'),

    STRIPE_SECRET_KEY: z.string().optional(),
    STRIPE_WEBHOOK_SECRET: z.string().optional(),
    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),
    CLAUDE_API_KEY: z.string().optional(),
    // --- Sprint 12: AI Gateway ---
    AI_PROVIDER: z.enum(['mock', 'claude', 'openai', 'gemini', 'ollama']).default('mock'),
    AI_MODEL: z.string().optional(),
    OPENAI_API_KEY: z.string().optional(),
    GEMINI_API_KEY: z.string().optional(),
    OLLAMA_BASE_URL: z.string().url().default('http://localhost:11434'),
    AI_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
    AI_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
    N8N_WEBHOOK_SECRET: z.string().optional(),

    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: z.coerce.boolean().default(false),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_FROM_ADDRESS: z.union([z.string().email(), z.literal('')]).optional(),
    ADMIN_NOTIFICATION_EMAIL: z.union([z.string().email(), z.literal('')]).optional(),

    // --- Sprint 10 additions ---
    RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(15 * 60 * 1000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
    AUTH_RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(15 * 60 * 1000),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
    CACHE_DRIVER: z.enum(['memory', 'redis']).default('memory'),
    CACHE_DEFAULT_TTL_SECONDS: z.coerce.number().int().positive().default(60),
    SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  })
  .superRefine((data, ctx) => {
    if (data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'must differ from JWT_ACCESS_SECRET',
      });
    }

    if (data.NODE_ENV === 'production') {
      if (data.JWT_ACCESS_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_ACCESS_SECRET'],
          message: 'must be at least 32 characters in production',
        });
      }
      if (data.JWT_REFRESH_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message: 'must be at least 32 characters in production',
        });
      }
      if (/localhost|127\.0\.0\.1/.test(data.CORS_ORIGIN)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CORS_ORIGIN'],
          message: 'must not be localhost in production',
        });
      }
    }
  });

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const issueLines = result.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  // eslint-disable-next-line no-console
  console.error(
    `[FATAL] Invalid environment configuration:\n${issueLines}\n\n` +
      'Copy .env.example to .env and fill in real values.',
  );
  process.exit(1);
}

const parsed = result.data;

// Non-fatal production warnings: these don't prevent boot (unlike the
// hard failures above), since a server can still run without email —
// but a real operator needs to know these features silently won't work.
if (parsed.NODE_ENV === 'production') {
  if (!parsed.SMTP_HOST) {
    // eslint-disable-next-line no-console
    console.warn('[WARN] SMTP_HOST is not configured — outgoing email will fail.');
  }
  if (!parsed.ADMIN_NOTIFICATION_EMAIL) {
    // eslint-disable-next-line no-console
    console.warn(
      '[WARN] ADMIN_NOTIFICATION_EMAIL is not configured — low-stock alerts have no recipient.',
    );
  }
}

export const config = Object.freeze({
  env: parsed.NODE_ENV,
  port: parsed.PORT,
  isProduction: parsed.NODE_ENV === 'production',
  isDevelopment: parsed.NODE_ENV === 'development',
  isTest: parsed.NODE_ENV === 'test',

  mongo: {
    uri: parsed.MONGO_URI,
  },

  cors: {
    origin: parsed.CORS_ORIGIN,
    // Comma-separated multi-origin support, additive — existing
    // single-origin consumers (app.js currently) are unaffected since
    // `origin` above is preserved unchanged.
    origins: parsed.CORS_ORIGIN.split(',')
      .map((o) => o.trim())
      .filter(Boolean),
  },

  logging: {
    level: parsed.LOG_LEVEL,
  },

  jwt: {
    accessSecret: parsed.JWT_ACCESS_SECRET,
    refreshSecret: parsed.JWT_REFRESH_SECRET,
    accessExpiry: parsed.JWT_ACCESS_EXPIRY,
    refreshExpiry: parsed.JWT_REFRESH_EXPIRY,
  },

  stripe: {
    secretKey: parsed.STRIPE_SECRET_KEY,
    webhookSecret: parsed.STRIPE_WEBHOOK_SECRET,
  },

  cloudinary: {
    cloudName: parsed.CLOUDINARY_CLOUD_NAME,
    apiKey: parsed.CLOUDINARY_API_KEY,
    apiSecret: parsed.CLOUDINARY_API_SECRET,
  },

  claude: {
    apiKey: parsed.CLAUDE_API_KEY,
  },

  ai: {
    provider: parsed.AI_PROVIDER,
    model: parsed.AI_MODEL,
    claudeApiKey: parsed.CLAUDE_API_KEY,
    openaiApiKey: parsed.OPENAI_API_KEY,
    geminiApiKey: parsed.GEMINI_API_KEY,
    ollamaBaseUrl: parsed.OLLAMA_BASE_URL,
    timeoutMs: parsed.AI_TIMEOUT_MS,
    maxRetries: parsed.AI_MAX_RETRIES,
  },

  n8n: {
    webhookSecret: parsed.N8N_WEBHOOK_SECRET,
  },

  smtp: {
    host: parsed.SMTP_HOST,
    port: parsed.SMTP_PORT,
    secure: parsed.SMTP_SECURE,
    user: parsed.SMTP_USER,
    pass: parsed.SMTP_PASS,
    fromAddress: parsed.SMTP_FROM_ADDRESS,
  },

  adminNotificationEmail: parsed.ADMIN_NOTIFICATION_EMAIL,

  rateLimit: {
    windowMs: parsed.RATE_LIMIT_WINDOW_MS,
    max: parsed.RATE_LIMIT_MAX,
    authWindowMs: parsed.AUTH_RATE_LIMIT_WINDOW_MS,
    authMax: parsed.AUTH_RATE_LIMIT_MAX,
  },

  cache: {
    driver: parsed.CACHE_DRIVER,
    defaultTtlSeconds: parsed.CACHE_DEFAULT_TTL_SECONDS,
  },

  shutdown: {
    timeoutMs: parsed.SHUTDOWN_TIMEOUT_MS,
  },
});

export default config;
