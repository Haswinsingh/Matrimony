import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';
const isVercel = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_URL);
const defaultFrontendOrigin =
  isProd || isVercel ? 'https://matrimony-ten-amber.vercel.app' : 'http://localhost:5173';

function normalizeOrigin(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  API_VERSION: z.string().default('v1'),
  FRONTEND_URL: z.string().url().optional(),
  CLIENT_URL: z.string().url().default(defaultFrontendOrigin),
  ALLOWED_ORIGINS: z.string().default(defaultFrontendOrigin),
  MONGODB_URI: z.string().min(1).optional(),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32)
    .default(isProd ? '' : 'dev-only-access-secret-change-in-production-32chars'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32)
    .default(isProd ? '' : 'dev-only-refresh-secret-change-in-production-32chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  JWT_ISSUER: z.string().default('tamil-matrimony-api'),
  JWT_AUDIENCE: z.string().default('tamil-matrimony-client'),
  OTP_SECRET: z
    .string()
    .min(32)
    .default(isProd ? '' : 'dev-only-otp-hmac-secret-change-in-production-32c'),
  COOKIE_DOMAIN: z.string().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  RAZORPAY_LIVE_MODE: z.coerce.boolean().default(false),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default('Tamil Matrimony <no-reply@tamilmatrimony.example>'),
  SMS_PROVIDER: z.enum(['disabled', 'msg91', 'twilio']).default('disabled'),
  SMS_API_KEY: z.string().optional(),
  SMS_SENDER_ID: z.string().default('TMATRI'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const configuredOrigins = new Set<string>();
const hasExplicitCors = Boolean(
  process.env.ALLOWED_ORIGINS || process.env.FRONTEND_URL || process.env.CLIENT_URL,
);

if (process.env.ALLOWED_ORIGINS || !hasExplicitCors) {
  for (const raw of parsed.data.ALLOWED_ORIGINS.split(',')) {
    const normalized = normalizeOrigin(raw);
    if (normalized && normalized !== '*') {
      configuredOrigins.add(normalized);
    }
  }
}

if (parsed.data.FRONTEND_URL) {
  configuredOrigins.add(normalizeOrigin(parsed.data.FRONTEND_URL));
}

if (process.env.CLIENT_URL || (!parsed.data.FRONTEND_URL && !process.env.ALLOWED_ORIGINS)) {
  configuredOrigins.add(normalizeOrigin(parsed.data.CLIENT_URL));
}

if (isProd || isVercel) {
  // Never leave unconfigured localhost origins active on production serverless runtimes
  if (!process.env.ALLOWED_ORIGINS) {
    configuredOrigins.delete('http://localhost:5173');
  }
  configuredOrigins.add('https://matrimony-ten-amber.vercel.app');
}

const resolvedFrontendUrl = normalizeOrigin(
  parsed.data.FRONTEND_URL ??
    (process.env.CLIENT_URL ? parsed.data.CLIENT_URL : defaultFrontendOrigin),
);

export const env = {
  ...parsed.data,
  isVercel,
  FRONTEND_URL: resolvedFrontendUrl,
  CLIENT_URL: resolvedFrontendUrl,
  allowedOriginsList: Array.from(configuredOrigins),
};
