import {
  getOptionalRuntimeSecret,
  WHATSAPP_CLOUD_ACCESS_TOKEN,
  WHATSAPP_PHONE_NUMBER_ID,
} from '../config/secrets';

export interface WhatsAppCloudDispatchResult {
  configured: boolean;
  sent: boolean;
  providerMessageId: string | null;
  reason?: string;
}

export function isWhatsAppCloudConfigured(): boolean {
  const token = getOptionalRuntimeSecret(WHATSAPP_CLOUD_ACCESS_TOKEN, 'WHATSAPP_CLOUD_ACCESS_TOKEN');
  const phoneId = getOptionalRuntimeSecret(WHATSAPP_PHONE_NUMBER_ID, 'WHATSAPP_PHONE_NUMBER_ID');
  return Boolean(token && phoneId);
}

export function normalizeIndianPhoneToE164Digits(rawPhone: string | null | undefined): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}

export function buildClickToWhatsAppUrl(rawPhone: string | null | undefined, messageText: string): string | null {
  const e164 = normalizeIndianPhoneToE164Digits(rawPhone);
  if (!e164) return null;
  return `https://wa.me/${e164}?text=${encodeURIComponent(messageText)}`;
}

/**
 * Optional WhatsApp Business Cloud API adapter.
 * Strictly gated by WHATSAPP_CLOUD_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID.
 * Never fabricates external delivery when secrets are unconfigured.
 */
export async function sendWhatsAppCloudTemplate(params: {
  rawPhone: string | null | undefined;
  templateName: string;
  languageCode?: string;
  bodyParameters: string[];
}): Promise<WhatsAppCloudDispatchResult> {
  const token = getOptionalRuntimeSecret(WHATSAPP_CLOUD_ACCESS_TOKEN, 'WHATSAPP_CLOUD_ACCESS_TOKEN');
  const phoneNumberId = getOptionalRuntimeSecret(WHATSAPP_PHONE_NUMBER_ID, 'WHATSAPP_PHONE_NUMBER_ID');

  if (!token || !phoneNumberId) {
    return {
      configured: false,
      sent: false,
      providerMessageId: null,
      reason: 'WHATSAPP_CLOUD_NOT_CONFIGURED',
    };
  }

  const recipientDigits = normalizeIndianPhoneToE164Digits(params.rawPhone);
  if (!recipientDigits) {
    return {
      configured: true,
      sent: false,
      providerMessageId: null,
      reason: 'INVALID_RECIPIENT_PHONE',
    };
  }

  try {
    const response = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: recipientDigits,
        type: 'template',
        template: {
          name: params.templateName,
          language: { code: params.languageCode ?? 'en' },
          components: [
            {
              type: 'body',
              parameters: params.bodyParameters.map((text) => ({ type: 'text', text })),
            },
          ],
        },
      }),
    });

    if (!response.ok) {
      return {
        configured: true,
        sent: false,
        providerMessageId: null,
        reason: `WHATSAPP_API_HTTP_${response.status}`,
      };
    }

    const payload = (await response.json()) as { messages?: Array<{ id?: string }> };
    return {
      configured: true,
      sent: true,
      providerMessageId: payload.messages?.[0]?.id ?? null,
    };
  } catch (err) {
    return {
      configured: true,
      sent: false,
      providerMessageId: null,
      reason: err instanceof Error ? err.message : 'WHATSAPP_REQUEST_FAILED',
    };
  }
}
