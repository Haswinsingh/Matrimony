import { env } from '../config/env';

export interface SmsSendResult {
  status: 'SENT' | 'FAILED' | 'SKIPPED';
  attempts: number;
  error?: string;
}

export interface SmsTransport {
  send: (payload: { to: string; message: string }) => Promise<void>;
}

const defaultSmsTransport: SmsTransport = {
  async send({ to, message }) {
    if (env.SMS_PROVIDER === 'disabled' || !env.SMS_API_KEY) {
      throw new Error('SMS provider is not configured');
    }

    if (env.SMS_PROVIDER === 'msg91') {
      const res = await fetch('https://control.msg91.com/api/v5/flow/', {
        method: 'POST',
        headers: {
          authkey: env.SMS_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: env.SMS_SENDER_ID,
          mobiles: to.replace(/^\+/, ''),
          message,
        }),
      });
      if (!res.ok) throw new Error(`MSG91 error (${res.status})`);
      return;
    }

    throw new Error(`SMS provider ${env.SMS_PROVIDER} endpoint not configured`);
  },
};

/**
 * Sends transactional/security SMS with bounded retries.
 * Never include sensitive profile or horoscope information in SMS messages.
 */
export async function sendSmsWithRetry(
  to: string,
  message: string,
  transport: SmsTransport = defaultSmsTransport,
  maxAttempts = 2,
): Promise<SmsSendResult> {
  if ((env.SMS_PROVIDER === 'disabled' || !env.SMS_API_KEY) && transport === defaultSmsTransport) {
    return { status: 'SKIPPED', attempts: 0 };
  }

  let lastError: string | undefined;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await transport.send({ to, message });
      return { status: 'SENT', attempts: attempt };
    } catch (error) {
      lastError = error instanceof Error ? error.message : 'SMS delivery error';
    }
  }

  return { status: 'FAILED', attempts: maxAttempts, error: lastError };
}
