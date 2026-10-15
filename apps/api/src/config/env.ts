import type { ConfigFactory } from '@nestjs/config';

const productionRequired = [
  'DATABASE_URL',
  'REDIS_URL',
  'S3_BUCKET',
  'S3_ACCESS_KEY',
  'S3_SECRET_KEY',
  'JWT_ACCESS_SECRET',
  'ADMIN_WEB_URL',
  'RECRUITER_WEB_URL',
] as const;

export function validateEnvironment(env: NodeJS.ProcessEnv) {
  if (env.NODE_ENV !== 'production') return env;

  const missing = productionRequired.filter((key) => !env[key]?.trim());
  if (missing.length > 0) {
    throw new Error(`Missing production environment variables: ${missing.join(', ')}`);
  }

  if ((env.AI_PROVIDER === 'gemini' || env.SCORING_PROVIDER === 'gemini') && !env.GEMINI_API_KEY?.trim()) {
    throw new Error('GEMINI_API_KEY is required when a Gemini provider is enabled');
  }

  for (const key of ['JWT_ACCESS_SECRET']) {
    if ((env[key] ?? '').length < 32) {
      throw new Error(`${key} must contain at least 32 characters in production`);
    }
  }

  if (env.JWT_ACCESS_SECRET === 'replace-with-a-long-local-secret' || env.SEED_DEFAULT_PASSWORD === '123456') {
    throw new Error('Local credentials cannot be used in production');
  }

  return env;
}

export const productionConfig: ConfigFactory = () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  corsOrigins: (process.env.CORS_ORIGINS ?? [process.env.ADMIN_WEB_URL, process.env.RECRUITER_WEB_URL].filter(Boolean).join(','))
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
});
