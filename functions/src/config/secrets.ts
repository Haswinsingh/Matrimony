import { defineSecret, defineString } from 'firebase-functions/params';

/**
 * Secrets managed via Google Cloud / Firebase Secret Manager.
 * Never store literal secret values in source code or Firestore.
 */
export const RAZORPAY_KEY_ID = defineSecret('RAZORPAY_KEY_ID');
export const RAZORPAY_KEY_SECRET = defineSecret('RAZORPAY_KEY_SECRET');
export const RAZORPAY_WEBHOOK_SECRET = defineSecret('RAZORPAY_WEBHOOK_SECRET');
export const EVENT_QR_SIGNING_SECRET = defineSecret('EVENT_QR_SIGNING_SECRET');
export const WHATSAPP_CLOUD_ACCESS_TOKEN = defineSecret('WHATSAPP_CLOUD_ACCESS_TOKEN');
export const WHATSAPP_PHONE_NUMBER_ID = defineSecret('WHATSAPP_PHONE_NUMBER_ID');

export const APP_BASE_URL = defineString('APP_BASE_URL', {
  default: 'http://localhost:5173',
});

export function getRuntimeSecret(secretParam: { value: () => string }, envFallbackKey: string): string {
  try {
    const val = secretParam.value();
    if (val) return val;
  } catch {
    // Falls back to process.env during unit tests or local emulator execution
  }
  const fallback = process.env[envFallbackKey] ?? '';
  if (!fallback) {
    throw new Error(`Missing required runtime secret/environment variable: ${envFallbackKey}`);
  }
  return fallback;
}

export function getOptionalRuntimeSecret(
  secretParam: { value: () => string },
  envFallbackKey: string,
  defaultValue = ''
): string {
  try {
    const val = secretParam.value();
    if (val) return val;
  } catch {
    // Falls back cleanly during tests or optional third-party features
  }
  return process.env[envFallbackKey] ?? defaultValue;
}
