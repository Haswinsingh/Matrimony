import { defineSecret, defineString } from 'firebase-functions/params';

/**
 * Secrets managed via Google Cloud / Firebase Secret Manager.
 * Never store literal secret values in source code or Firestore.
 */
export const RAZORPAY_KEY_ID = defineSecret('RAZORPAY_KEY_ID');
export const RAZORPAY_KEY_SECRET = defineSecret('RAZORPAY_KEY_SECRET');
export const RAZORPAY_WEBHOOK_SECRET = defineSecret('RAZORPAY_WEBHOOK_SECRET');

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
