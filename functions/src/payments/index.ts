import { onCall, onRequest } from 'firebase-functions/v2/https';
import { adminDb } from '../config/firebase';
import { COLLECTIONS } from '../config/constants';
import {
  EVENT_QR_SIGNING_SECRET,
  getRuntimeSecret,
  RAZORPAY_KEY_ID,
  RAZORPAY_KEY_SECRET,
  RAZORPAY_WEBHOOK_SECRET,
} from '../config/secrets';
import { requireAuth } from '../utils/errors';
import {
  createEventPaymentOrderHandler,
  createLiveRazorpayGateway,
  createPaymentOrderHandler,
  generatePaymentReceiptHandler,
  getPaymentHistoryHandler,
  getPaymentStatusHandler,
  processRazorpayWebhookHandler,
  reconcilePaymentStatusHandler,
  verifyEventPaymentHandler,
  verifyPaymentHandler,
} from './paymentService';

async function checkIsActiveAdmin(uid: string, tokenRole: unknown): Promise<boolean> {
  if (tokenRole !== 'ADMIN') return false;
  const snap = await adminDb.collection(COLLECTIONS.ADMINS).doc(uid).get();
  return snap.exists && snap.data()?.active === true;
}

export const createPaymentOrder = onCall(
  { secrets: [RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET] },
  async (request) => {
    const uid = requireAuth(request);
    const keyId = getRuntimeSecret(RAZORPAY_KEY_ID, 'RAZORPAY_KEY_ID');
    const keySecret = getRuntimeSecret(RAZORPAY_KEY_SECRET, 'RAZORPAY_KEY_SECRET');
    const gateway = createLiveRazorpayGateway(keyId, keySecret);
    return createPaymentOrderHandler(uid, keyId, gateway);
  }
);

export const verifyPayment = onCall(
  { secrets: [RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET] },
  async (request) => {
    const uid = requireAuth(request);
    const keyId = getRuntimeSecret(RAZORPAY_KEY_ID, 'RAZORPAY_KEY_ID');
    const keySecret = getRuntimeSecret(RAZORPAY_KEY_SECRET, 'RAZORPAY_KEY_SECRET');
    const gateway = createLiveRazorpayGateway(keyId, keySecret);
    return verifyPaymentHandler(uid, request.data, keySecret, gateway);
  }
);

export const razorpayWebhook = onRequest(
  { secrets: [RAZORPAY_WEBHOOK_SECRET, EVENT_QR_SIGNING_SECRET, RAZORPAY_KEY_SECRET] },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method Not Allowed' });
      return;
    }
    try {
      const webhookSecret = getRuntimeSecret(RAZORPAY_WEBHOOK_SECRET, 'RAZORPAY_WEBHOOK_SECRET');
      const signatureHeader = String(req.header('x-razorpay-signature') ?? '');
      const eventIdHeader = req.header('x-razorpay-event-id') ?? undefined;
      const rawBody = Buffer.isBuffer(req.rawBody)
        ? req.rawBody
        : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}), 'utf8');

      const result = await processRazorpayWebhookHandler({
        rawBody,
        signatureHeader,
        eventIdHeader,
        webhookSecret,
      });
      res.status(200).json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Webhook rejected';
      const statusCode = msg.toLowerCase().includes('signature') ? 401 : 400;
      res.status(statusCode).json({ ok: false, error: msg });
    }
  }
);

export const getPaymentStatus = onCall(async (request) => {
  const uid = requireAuth(request);
  return getPaymentStatusHandler(uid, request.auth?.token?.role);
});

export const getPaymentHistory = onCall(async (request) => {
  const uid = requireAuth(request);
  const isAdmin = await checkIsActiveAdmin(uid, request.auth?.token?.role);
  return getPaymentHistoryHandler(uid, isAdmin, request.data);
});

export const generatePaymentReceipt = onCall(async (request) => {
  const uid = requireAuth(request);
  const isAdmin = await checkIsActiveAdmin(uid, request.auth?.token?.role);
  return generatePaymentReceiptHandler(uid, isAdmin, request.data);
});

export const reconcilePaymentStatus = onCall(
  { secrets: [RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET] },
  async (request) => {
    const uid = requireAuth(request);
    const isAdmin = await checkIsActiveAdmin(uid, request.auth?.token?.role);
    const keyId = getRuntimeSecret(RAZORPAY_KEY_ID, 'RAZORPAY_KEY_ID');
    const keySecret = getRuntimeSecret(RAZORPAY_KEY_SECRET, 'RAZORPAY_KEY_SECRET');
    const gateway = createLiveRazorpayGateway(keyId, keySecret);
    return reconcilePaymentStatusHandler(uid, isAdmin, request.data, gateway);
  }
);

export const createEventPaymentOrder = onCall(
  { secrets: [RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET] },
  async (request) => {
    const uid = requireAuth(request);
    const keyId = getRuntimeSecret(RAZORPAY_KEY_ID, 'RAZORPAY_KEY_ID');
    const keySecret = getRuntimeSecret(RAZORPAY_KEY_SECRET, 'RAZORPAY_KEY_SECRET');
    const gateway = createLiveRazorpayGateway(keyId, keySecret);
    return createEventPaymentOrderHandler(uid, request.data, keyId, gateway);
  }
);

export const verifyEventPayment = onCall(
  { secrets: [RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, EVENT_QR_SIGNING_SECRET] },
  async (request) => {
    const uid = requireAuth(request);
    const keyId = getRuntimeSecret(RAZORPAY_KEY_ID, 'RAZORPAY_KEY_ID');
    const keySecret = getRuntimeSecret(RAZORPAY_KEY_SECRET, 'RAZORPAY_KEY_SECRET');
    const gateway = createLiveRazorpayGateway(keyId, keySecret);
    return verifyEventPaymentHandler(uid, request.data, keySecret, gateway);
  }
);
