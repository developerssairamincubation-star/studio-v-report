import 'dotenv/config';

import { z } from 'zod';

const booleanish = z
  .union([z.boolean(), z.string()])
  .transform((value) => {
    if (typeof value === 'boolean') {
      return value;
    }

    return value.toLowerCase() === 'true';
  });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  API_PREFIX: z.string().default('/api/v1'),
  CORS_ORIGIN: z.string().default('http://localhost:3001'),

  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().default(5432),
  DB_NAME: z.string().default('videoeval'),
  DB_USER: z.string().default('admin'),
  DB_PASSWORD: z.string().default('admin'),
  DB_POOL_MIN: z.coerce.number().default(2),
  DB_POOL_MAX: z.coerce.number().default(20),
  DB_SSL: booleanish.default(false),

  REDIS_URL: z.string().url().default('redis://localhost:6379'),
  REDIS_KEY_PREFIX: z.string().default('ve:'),

  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRY: z.string().default('15m'),
  JWT_REFRESH_EXPIRY: z.string().default('7d'),

  BCRYPT_ROUNDS: z.coerce.number().min(10).max(14).default(12),

  INVITE_TOKEN_EXPIRY_DAYS: z.coerce.number().int().min(1).default(7),
  APP_BASE_URL: z.string().url().default('http://localhost:3001'),

  STORAGE_PROVIDER: z.enum(['s3', 'gcs']).default('s3'),
  AWS_REGION: z.string().default('ap-south-1'),
  AWS_S3_BUCKET: z.string().default('videoeval-media'),
  AWS_ACCESS_KEY_ID: z.string().default('minioadmin'),
  AWS_SECRET_ACCESS_KEY: z.string().default('minioadmin'),
  AWS_SESSION_TOKEN: z.string().optional().default(''),
  // Set to MinIO URL for local dev (e.g. http://localhost:9000), leave blank for real AWS
  AWS_S3_ENDPOINT: z.string().url().optional(),
  PRESIGNED_UPLOAD_EXPIRY_SECONDS: z.coerce.number().int().positive().default(7200),
  PRESIGNED_DOWNLOAD_EXPIRY_SECONDS: z.coerce.number().int().positive().default(900),

  AI_PROVIDER: z.enum(['gemini', 'local']).default('gemini'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  MAX_VIDEO_SIZE_MB: z.coerce.number().int().positive().default(500),
  VIDEO_ALLOWED_FORMATS: z.string().default('video/mp4,video/webm,video/quicktime'),
  EVAL_QUEUE_CONCURRENCY: z.coerce.number().int().positive().default(3),
  EVAL_RATE_MAX: z.coerce.number().int().positive().default(10),
  EVAL_RATE_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  NOTIFY_QUEUE_CONCURRENCY: z.coerce.number().int().positive().default(5),
  VLLM_BASE_URL: z.string().url().default('http://localhost:8000/v1'),
  WHISPER_BASE_URL: z.string().url().default('http://localhost:8001'),

  EMAIL_PROVIDER: z.enum(['resend', 'nodemailer']).default('nodemailer'),
  RESEND_API_KEY: z.string().optional().default(''),
  SMTP_HOST: z.string().default('smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().int().default(465),
  SMTP_SECURE: booleanish.default(true),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  EMAIL_FROM: z.string().min(3).default('VideoEval <no-reply@gmail.com>'),
  PASSWORD_RESET_TOKEN_EXPIRY_MINUTES: z.coerce.number().int().positive().default(60),
  FORGOT_PASSWORD_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
  FORGOT_PASSWORD_RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().positive().default(600),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_AUTH_MAX: z.coerce.number().int().positive().default(10),
  RATE_LIMIT_API_MAX: z.coerce.number().int().positive().default(200),

  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error']).default('info'),
  LOG_PRETTY: booleanish.default(true),
});

export const config = envSchema.parse(process.env);

export type AppConfig = typeof config;
