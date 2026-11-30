import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  API_VERSION: z.string().default('v1'),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:5173'),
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

export const env = {
  ...parsed.data,
  allowedOriginsList: parsed.data.ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
