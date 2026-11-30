import { env } from '../config/env';

export type EmailTemplateKey =
  | 'WELCOME'
  | 'EMAIL_VERIFICATION'
  | 'OTP_VERIFICATION'
  | 'PASSWORD_RESET'
  | 'PROFILE_APPROVED'
  | 'PROFILE_REJECTED'
  | 'NEW_INTEREST'
  | 'INTEREST_ACCEPTED'
  | 'MEMBERSHIP_ACTIVATED'
  | 'PAYMENT_RECEIPT'
  | 'MEMBERSHIP_EXPIRY';

export interface EmailSendResult {
  status: 'SENT' | 'FAILED' | 'SKIPPED';
  attempts: number;
  error?: string;
}

export interface EmailTransport {
  send: (payload: { to: string; subject: string; html: string }) => Promise<void>;
}

const defaultResendTransport: EmailTransport = {
  async send({ to, subject, html }) {
    if (!env.RESEND_API_KEY) {
      throw new Error('RESEND_API_KEY is not configured');
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to,
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Resend API error (${res.status}): ${text}`);
    }
  },
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderEmailTemplate(
  template: EmailTemplateKey,
  params: { name?: string; title?: string; body: string; lang?: 'en' | 'ta' },
): { subject: string; html: string } {
  const isTa = params.lang === 'ta';
  const brand = isTa ? 'தமிழ் மேட்ரிமோனி' : 'Tamil Matrimony';
  const greeting = params.name
    ? isTa
      ? `வணக்கம் ${escapeHtml(params.name)},`
      : `Vanakkam ${escapeHtml(params.name)},`
    : isTa
      ? 'வணக்கம்,'
      : 'Vanakkam,';

  const subjectMap: Record<EmailTemplateKey, string> = {
    WELCOME: isTa ? 'தமிழ் மேட்ரிமோனிக்கு நல்வரவு' : 'Welcome to Tamil Matrimony',
    EMAIL_VERIFICATION: isTa ? 'மின்னஞ்சல் சரிபார்ப்பு' : 'Verify Your Email Address',
    OTP_VERIFICATION: isTa ? 'OTP சரிபார்ப்பு குறியீடு' : 'Your Verification Code',
    PASSWORD_RESET: isTa ? 'கடவுச்சொல் மாற்றம்' : 'Password Reset Request',
    PROFILE_APPROVED: isTa ? 'உங்கள் சுயவிவரம் அங்கீகரிக்கப்பட்டது' : 'Your Profile Has Been Approved',
    PROFILE_REJECTED: isTa ? 'சுயவிவர மதிப்பாய்வு தகவல்' : 'Profile Review Update',
    NEW_INTEREST: isTa ? 'புதிய திருமண விருப்பம்' : 'New Marriage Interest Received',
    INTEREST_ACCEPTED: isTa ? 'உங்கள் விருப்பம் ஏற்கப்பட்டது' : 'Your Interest Was Accepted',
    MEMBERSHIP_ACTIVATED: isTa ? 'உறுப்பினர் திட்டம் இயக்கப்பட்டது' : 'Membership Activated',
    PAYMENT_RECEIPT: isTa ? 'கட்டண ரசீது' : 'Payment Receipt — Tamil Matrimony',
    MEMBERSHIP_EXPIRY: isTa ? 'உறுப்பினர் திட்டம் முடிவடைகிறது' : 'Membership Expiry Reminder',
  };

  const subject = params.title ?? subjectMap[template];
  const html = `
    <div style="font-family: Georgia, serif; background-color: #FAF6F0; padding: 24px; color: #221F1F;">
      <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border: 1px solid #D4AF37; border-radius: 12px; overflow: hidden;">
        <div style="background: #6B1D2F; color: #FFFFFF; padding: 20px 24px;">
          <h1 style="margin: 0; font-size: 20px; color: #D4AF37;">${brand}</h1>
        </div>
        <div style="padding: 24px; font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6;">
          <p style="margin-top: 0;">${greeting}</p>
          <p>${escapeHtml(params.body)}</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="font-size: 12px; color: #666; margin-bottom: 0;">
            ${brand} — Trusted Tamil Matrimonial Platform
          </p>
        </div>
      </div>
    </div>
  `;

  return { subject, html };
}

/**
 * Sends an email with bounded retries. Never throws to callers so payment or
 * core registration flows remain resilient even if the email provider is down.
 */
export async function sendEmailWithRetry(
  to: string,
  template: EmailTemplateKey,
  params: { name?: string; title?: string; body: string; lang?: 'en' | 'ta' },
  transport: EmailTransport = defaultResendTransport,
  maxAttempts = 3,
): Promise<EmailSendResult> {
  if (!env.RESEND_API_KEY && transport === defaultResendTransport) {
    return { status: 'SKIPPED', attempts: 0 };
  }

  const { subject, html } = renderEmailTemplate(template, params);
  let lastError: string | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await transport.send({ to, subject, html });
      return { status: 'SENT', attempts: attempt };
    } catch (error) {
      lastError = error instanceof Error ? error.message : 'Email delivery error';
    }
  }

  return { status: 'FAILED', attempts: maxAttempts, error: lastError };
}
