import crypto from 'crypto';
import { Types } from 'mongoose';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { OtpChannel, OtpPurpose, OtpVerification } from '../models';

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

// Test-only in-memory store for isolated automated tests (never populated in production)
const testOtpCapture = new Map<string, string>();

export function testOnlyGetLastOtp(target: string, purpose: OtpPurpose): string | undefined {
  if (env.NODE_ENV !== 'test') {
    return undefined;
  }
  return testOtpCapture.get(`${purpose}:${target}`);
}

export function hashOtp(otp: string): string {
  return crypto.createHmac('sha256', env.OTP_SECRET).update(otp).digest('hex');
}

function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

async function dispatchOtp(
  channel: OtpChannel,
  target: string,
  purpose: OtpPurpose,
  otp: string,
): Promise<void> {
  if (env.NODE_ENV === 'test') {
    testOtpCapture.set(`${purpose}:${target}`, otp);
    return;
  }

  if (env.NODE_ENV === 'development') {
    // Development simulation only: never log raw OTPs in production
    console.info(`[DEV OTP SIMULATION] Dispatched ${purpose} OTP to ${channel} (${target})`);
    return;
  }

  // Production: pluggable SMS/Email provider integration point
  // Configured via EMAIL_PROVIDER_* / SMS_PROVIDER_* environment variables in deployment
  throw new AppError(
    `${channel} OTP delivery provider is not configured for production`,
    503,
  );
}

export async function createAndSendOtp(
  userId: Types.ObjectId,
  purpose: OtpPurpose,
  channel: OtpChannel,
  target: string,
): Promise<void> {
  // Invalidate previous unconsumed OTPs for the same user and purpose
  await OtpVerification.updateMany(
    { userId, purpose, consumedAt: { $exists: false } },
    { $set: { consumedAt: new Date() } },
  );

  const otp = generateSixDigitOtp();
  const otpHash = hashOtp(otp);

  await OtpVerification.create({
    userId,
    purpose,
    channel,
    target,
    otpHash,
    attempts: 0,
    maxAttempts: MAX_OTP_ATTEMPTS,
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });

  await dispatchOtp(channel, target, purpose, otp);
}

export async function verifyOtpCode(
  userId: Types.ObjectId,
  purpose: OtpPurpose,
  otpInput: string,
): Promise<void> {
  const record = await OtpVerification.findOne({
    userId,
    purpose,
    consumedAt: { $exists: false },
  })
    .select('+otpHash')
    .sort({ createdAt: -1 });

  if (!record) {
    throw new AppError('Invalid or expired OTP', 400);
  }

  if (record.expiresAt.getTime() < Date.now()) {
    record.consumedAt = new Date();
    await record.save();
    throw new AppError('OTP has expired. Please request a new code.', 400);
  }

  if (record.attempts >= record.maxAttempts) {
    record.consumedAt = new Date();
    await record.save();
    throw new AppError('Maximum OTP attempts exceeded. Please request a new code.', 429);
  }

  const candidateHash = hashOtp(otpInput);
  const isMatch = crypto.timingSafeEqual(
    Buffer.from(record.otpHash, 'hex'),
    Buffer.from(candidateHash, 'hex'),
  );

  if (!isMatch) {
    record.attempts += 1;
    if (record.attempts >= record.maxAttempts) {
      record.consumedAt = new Date();
    }
    await record.save();
    throw new AppError('Invalid or expired OTP', 400);
  }

  record.consumedAt = new Date();
  await record.save();
}
