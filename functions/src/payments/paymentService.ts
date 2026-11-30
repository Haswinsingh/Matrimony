import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { adminDb, adminStorage, FieldValue } from '../config/firebase';
import { BILLING_DEFAULTS, COLLECTIONS, MATRIMONY_ID_CONFIG, PAYMENT_PURPOSES } from '../config/constants';
import { writeAuditLog } from '../utils/audit';
import { allocateMatrimonyIdInTransaction } from '../profiles/profileService';
import {
  allocateEventReceiptNumberInTransaction,
  allocateEventRegistrationIdInTransaction,
  signEventQrPayload,
} from '../events/eventService';
import { dispatchUserNotification } from '../notifications/notificationService';
import type {
  EventPaymentDocument,
  EventRegistrationDocument,
  PaymentDocument,
  PaymentReceiptData,
  PaymentStatus,
  ProfilePrivateDocument,
  PublicProfileDocument,
  UserDocument,
} from '../types/domain';

export const verifyPaymentSchema = z.object({
  razorpayOrderId: z.string().trim().min(6),
  razorpayPaymentId: z.string().trim().min(6),
  razorpaySignature: z.string().trim().min(16),
});

export const reconcilePaymentSchema = z.object({
  razorpayOrderId: z.string().trim().min(6),
});

export const generateReceiptSchema = z.object({
  razorpayOrderId: z.string().trim().min(6),
});

export const paymentHistoryQuerySchema = z.object({
  status: z.enum(['ALL', 'CREATED', 'PENDING', 'SUCCESS', 'FAILED', 'REFUNDED']).default('ALL'),
  search: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const createEventPaymentOrderSchema = z.object({
  registrationId: z.string().trim().min(4).max(128),
});

export const verifyEventPaymentSchema = z.object({
  registrationId: z.string().trim().min(4).max(128).optional(),
  razorpayOrderId: z.string().trim().min(6),
  razorpayPaymentId: z.string().trim().min(6),
  razorpaySignature: z.string().trim().min(16),
});

export interface RazorpayOrderResult {
  id: string;
  amount: number;
  currency: string;
  status: string;
}

export interface RazorpayPaymentEntity {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  method?: string;
  error_description?: string;
}

export interface RazorpayGateway {
  createOrder(params: {
    amountPaise: number;
    currency: 'INR';
    receipt: string;
    notes: Record<string, string>;
  }): Promise<RazorpayOrderResult>;
  fetchPayment(paymentId: string): Promise<RazorpayPaymentEntity>;
  fetchOrderPayments(orderId: string): Promise<RazorpayPaymentEntity[]>;
}

export function createLiveRazorpayGateway(keyId: string, keySecret: string): RazorpayGateway {
  const instance = new Razorpay({ key_id: keyId, key_secret: keySecret });

  return {
    async createOrder({ amountPaise, currency, receipt, notes }) {
      const order = await instance.orders.create({
        amount: amountPaise,
        currency,
        receipt,
        notes,
      });
      return {
        id: String(order.id),
        amount: Number(order.amount),
        currency: String(order.currency),
        status: String(order.status),
      };
    },
    async fetchPayment(paymentId: string) {
      const payment = await instance.payments.fetch(paymentId);
      return {
        id: String(payment.id),
        order_id: String(payment.order_id),
        amount: Number(payment.amount),
        currency: String(payment.currency),
        status: String(payment.status),
        method: payment.method ? String(payment.method) : undefined,
        error_description: payment.error_description ? String(payment.error_description) : undefined,
      };
    },
    async fetchOrderPayments(orderId: string) {
      const res = await instance.orders.fetchPayments(orderId);
      const items = res.items ?? [];
      return items.map((p) => ({
        id: String(p.id),
        order_id: String(p.order_id),
        amount: Number(p.amount),
        currency: String(p.currency),
        status: String(p.status),
        method: p.method ? String(p.method) : undefined,
        error_description: p.error_description ? String(p.error_description) : undefined,
      }));
    },
  };
}

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string
): boolean {
  const expectedHex = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const providedBuf = Buffer.from(signature.trim(), 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export function verifyRazorpayWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string,
  webhookSecret: string
): boolean {
  if (!signatureHeader || !webhookSecret || rawBody.length === 0) return false;
  const expectedHex = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const providedBuf = Buffer.from(signatureHeader.trim(), 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

async function getServerRegistrationFee(): Promise<{ amountInr: number; amountPaise: number }> {
  try {
    const billingSnap = await adminDb.collection(COLLECTIONS.APP_SETTINGS).doc('billing').get();
    if (billingSnap.exists) {
      const feeInr = Number(billingSnap.data()?.registrationFeeInr ?? BILLING_DEFAULTS.REGISTRATION_FEE_INR);
      if (Number.isFinite(feeInr) && feeInr > 0) {
        return { amountInr: feeInr, amountPaise: Math.round(feeInr * 100) };
      }
    }
  } catch {
    // Default safely to trusted backend constant
  }
  return {
    amountInr: BILLING_DEFAULTS.REGISTRATION_FEE_INR,
    amountPaise: BILLING_DEFAULTS.REGISTRATION_FEE_PAISE,
  };
}

async function allocateReceiptNumberInTransaction(
  tx: FirebaseFirestore.Transaction
): Promise<string> {
  const counterRef = adminDb
    .collection(COLLECTIONS.COUNTERS)
    .doc(MATRIMONY_ID_CONFIG.RECEIPT_COUNTER_DOC);
  const snap = await tx.get(counterRef);
  const nextSeq = (snap.exists ? Number(snap.data()?.seq ?? 0) : 0) + 1;
  const year = new Date().getFullYear();
  const receiptNumber = `RCPT-${year}-${String(nextSeq).padStart(5, '0')}`;

  tx.set(
    counterRef,
    { seq: nextSeq, lastReceiptNumber: receiptNumber, updatedAt: FieldValue.serverTimestamp() },
    { merge: true }
  );
  return receiptNumber;
}

export function buildReceiptHtml(receipt: PaymentReceiptData): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Receipt ${receipt.receiptNumber}</title></head>
<body style="font-family:Arial,sans-serif;max-width:640px;margin:24px auto;padding:24px;border:2px solid #7B1835;border-radius:12px;">
  <h1 style="color:#7B1835;margin:0 0 4px;">${receipt.platformName}</h1>
  <p style="color:#666;margin:0 0 20px;">Official Registration Payment Receipt</p>
  <table style="width:100%;border-collapse:collapse;font-size:14px;">
    <tr><td style="padding:8px;border-bottom:1px solid #eee;"><strong>Receipt Number</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${receipt.receiptNumber}</td></tr>
    <tr><td style="padding:8px;border-bottom:1px solid #eee;"><strong>Matrimony ID</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${receipt.matrimonyId}</td></tr>
    <tr><td style="padding:8px;border-bottom:1px solid #eee;"><strong>Member Name</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${receipt.memberName}</td></tr>
    <tr><td style="padding:8px;border-bottom:1px solid #eee;"><strong>Transaction ID</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${receipt.transactionId}</td></tr>
    <tr><td style="padding:8px;border-bottom:1px solid #eee;"><strong>Razorpay Order ID</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${receipt.razorpayOrderId}</td></tr>
    <tr><td style="padding:8px;border-bottom:1px solid #eee;"><strong>Amount Paid</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">₹${receipt.amountInr} (${receipt.currency})</td></tr>
    <tr><td style="padding:8px;border-bottom:1px solid #eee;"><strong>Payment Date</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${receipt.paymentDate}</td></tr>
    <tr><td style="padding:8px;"><strong>Status</strong></td><td style="padding:8px;color:#047857;"><strong>${receipt.status}</strong></td></tr>
  </table>
</body>
</html>`;
}

async function persistReceiptArtifact(uid: string, receipt: PaymentReceiptData): Promise<string | null> {
  const storagePath = `receipts/${uid}/${receipt.receiptNumber}.html`;
  try {
    const html = buildReceiptHtml(receipt);
    await adminStorage.bucket().file(storagePath).save(Buffer.from(html, 'utf8'), {
      contentType: 'text/html; charset=utf-8',
      metadata: {
        metadata: { ownerUid: uid, receiptNumber: receipt.receiptNumber },
      },
    });
    return storagePath;
  } catch {
    // Non-fatal in unit tests or environments without initialized bucket
    return null;
  }
}

async function finalizeSuccessfulPaymentInTx(params: {
  tx: FirebaseFirestore.Transaction;
  paymentRef: FirebaseFirestore.DocumentReference;
  paymentDoc: PaymentDocument;
  razorpayPaymentId: string;
  paymentMethod: string | null;
  signatureVerified: boolean;
  webhookVerified: boolean;
  webhookEventId: string | null;
}): Promise<{ matrimonyId: string; receiptNumber: string; receiptData: PaymentReceiptData; alreadyProcessed: boolean }> {
  const {
    tx,
    paymentRef,
    paymentDoc,
    razorpayPaymentId,
    paymentMethod,
    signatureVerified,
    webhookVerified,
    webhookEventId,
  } = params;

  if (paymentDoc.status === 'SUCCESS' && paymentDoc.matrimonyId && paymentDoc.receiptNumber && paymentDoc.receiptData) {
    return {
      matrimonyId: paymentDoc.matrimonyId,
      receiptNumber: paymentDoc.receiptNumber,
      receiptData: paymentDoc.receiptData,
      alreadyProcessed: true,
    };
  }

  const userRef = adminDb.collection(COLLECTIONS.USERS).doc(paymentDoc.uid);
  const profileRef = adminDb.collection(COLLECTIONS.PROFILES).doc(paymentDoc.uid);
  const [userSnap, profileSnap] = await Promise.all([tx.get(userRef), tx.get(profileRef)]);

  if (!userSnap.exists) {
    throw new HttpsError('failed-precondition', 'User account does not exist.');
  }
  const userData = userSnap.data() as UserDocument;
  if (userData.accountStatus !== 'ACTIVE') {
    throw new HttpsError('permission-denied', 'Suspended or deactivated accounts cannot activate registration.');
  }

  if (!profileSnap.exists) {
    throw new HttpsError('failed-precondition', 'Registration profile not found.');
  }
  const profileData = profileSnap.data() as PublicProfileDocument;

  const matrimonyId = await allocateMatrimonyIdInTransaction(tx, paymentDoc.uid);
  const receiptNumber = await allocateReceiptNumberInTransaction(tx);
  const verifiedIso = new Date().toISOString();

  const receiptData: PaymentReceiptData = {
    platformName: 'Thirumana Sangamam — Tamil Community Matrimony',
    receiptNumber,
    matrimonyId,
    memberName: profileData.fullName || paymentDoc.memberName || 'Member',
    transactionId: razorpayPaymentId,
    razorpayOrderId: paymentDoc.razorpayOrderId,
    amountInr: paymentDoc.amountInr,
    currency: 'INR',
    paymentDate: verifiedIso,
    status: 'SUCCESS',
  };

  tx.update(paymentRef, {
    status: 'SUCCESS' as PaymentStatus,
    razorpayPaymentId,
    matrimonyId,
    receiptNumber,
    receiptData,
    paymentMethod: paymentMethod ?? paymentDoc.paymentMethod ?? null,
    razorpaySignatureVerified: signatureVerified || paymentDoc.razorpaySignatureVerified,
    webhookVerified: webhookVerified || paymentDoc.webhookVerified,
    webhookEventId: webhookEventId ?? paymentDoc.webhookEventId ?? null,
    failureReason: null,
    verifiedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  // Only verified payment transitions PENDING_PAYMENT -> PENDING_APPROVAL
  const nextProfileStatus =
    profileData.status === 'APPROVED' ? 'APPROVED' : 'PENDING_APPROVAL';

  tx.update(profileRef, {
    status: nextProfileStatus,
    paymentStatus: 'PAID',
    matrimonyId,
    matrimonyIdNormalized: matrimonyId.toLowerCase(),
    registrationStep: 8,
    updatedAt: FieldValue.serverTimestamp(),
  });

  const notifRef = adminDb.collection(COLLECTIONS.NOTIFICATIONS).doc();
  tx.set(notifRef, {
    notificationId: notifRef.id,
    uid: paymentDoc.uid,
    type: 'PAYMENT_SUCCESS',
    titleEn: `Payment Verified — Matrimony ID ${matrimonyId}`,
    titleTa: `கட்டணம் சரிபார்க்கப்பட்டது — வரன் எண் ${matrimonyId}`,
    bodyEn: `Your ₹${paymentDoc.amountInr} registration fee (Receipt ${receiptNumber}) is verified. Your profile is now pending administrator approval.`,
    bodyTa: `உங்கள் ₹${paymentDoc.amountInr} பதிவுக் கட்டணம் (ரசீது ${receiptNumber}) உறுதி செய்யப்பட்டது. நிர்வாக ஒப்புதலுக்குப் பின் சுயவிவரம் வெளியிடப்படும்.`,
    link: '/member',
    read: false,
    createdAt: FieldValue.serverTimestamp(),
  });

  return { matrimonyId, receiptNumber, receiptData, alreadyProcessed: false };
}

export async function createPaymentOrderHandler(
  uid: string,
  publicKeyId: string,
  gateway: RazorpayGateway
) {
  const [userSnap, profileSnap, privateSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.USERS).doc(uid).get(),
    adminDb.collection(COLLECTIONS.PROFILES).doc(uid).get(),
    adminDb.collection(COLLECTIONS.PROFILE_PRIVATE).doc(uid).get(),
  ]);

  if (!userSnap.exists) {
    throw new HttpsError('failed-precondition', 'Member account must be initialized first.');
  }
  const userData = userSnap.data() as UserDocument;
  if (userData.accountStatus !== 'ACTIVE' || (userData.role !== 'BRIDE' && userData.role !== 'GROOM')) {
    throw new HttpsError('permission-denied', 'Only active Bride/Groom accounts can pay registration fee.');
  }

  if (!profileSnap.exists) {
    throw new HttpsError('failed-precondition', 'Complete and submit your registration before payment.');
  }
  const profileData = profileSnap.data() as PublicProfileDocument;
  if (profileData.paymentStatus === 'PAID') {
    throw new HttpsError('already-exists', 'Registration fee is already paid and verified.');
  }
  if (profileData.status !== 'PENDING_PAYMENT') {
    throw new HttpsError(
      'failed-precondition',
      `Profile is not awaiting payment (current status: ${profileData.status}). Please submit Step 8 first.`
    );
  }

  const { amountInr, amountPaise } = await getServerRegistrationFee();

  // Reuse existing active CREATED/PENDING order for the same amount to avoid duplicate active orders
  const existingOrdersSnap = await adminDb
    .collection(COLLECTIONS.PAYMENTS)
    .where('uid', '==', uid)
    .where('status', 'in', ['CREATED', 'PENDING'])
    .limit(5)
    .get();

  const matchingActive = existingOrdersSnap.docs
    .map((d) => d.data() as PaymentDocument)
    .find((p) => p.amountPaise === amountPaise && p.currency === 'INR');

  const privData = privateSnap.exists ? (privateSnap.data() as ProfilePrivateDocument) : null;

  if (matchingActive) {
    return {
      orderId: matchingActive.razorpayOrderId,
      amountPaise: matchingActive.amountPaise,
      amountInr: matchingActive.amountInr,
      currency: 'INR' as const,
      keyId: publicKeyId,
      memberName: profileData.fullName || userData.displayName,
      memberEmail: privData?.email ?? userData.email ?? '',
      memberPhone: privData?.mobileNumber ?? userData.phoneNumber ?? '',
      reused: true,
    };
  }

  const shortReceipt = `reg_${uid.slice(0, 12)}_${Date.now()}`.slice(0, 40);
  const rzOrder = await gateway.createOrder({
    amountPaise,
    currency: 'INR',
    receipt: shortReceipt,
    notes: { uid, purpose: 'REGISTRATION_FEE' },
  });

  const paymentDoc: Omit<PaymentDocument, 'createdAt' | 'verifiedAt' | 'updatedAt'> & {
    createdAt: FirebaseFirestore.FieldValue;
    verifiedAt: null;
    updatedAt: FirebaseFirestore.FieldValue;
  } = {
    paymentId: rzOrder.id,
    orderId: rzOrder.id,
    razorpayOrderId: rzOrder.id,
    uid,
    matrimonyId: null,
    memberName: profileData.fullName || userData.displayName,
    purpose: 'REGISTRATION_FEE',
    amountInr,
    amountPaise,
    currency: 'INR',
    status: 'CREATED',
    razorpayPaymentId: null,
    razorpaySignatureVerified: false,
    webhookVerified: false,
    webhookEventId: null,
    receiptNumber: null,
    receiptStoragePath: null,
    receiptData: null,
    paymentMethod: null,
    failureReason: null,
    createdAt: FieldValue.serverTimestamp(),
    verifiedAt: null,
    updatedAt: FieldValue.serverTimestamp(),
  };

  await adminDb.collection(COLLECTIONS.PAYMENTS).doc(rzOrder.id).set(paymentDoc);

  await writeAuditLog({
    actorUid: uid,
    actorRole: userData.role,
    action: 'PAYMENT_ORDER_CREATED',
    targetCollection: COLLECTIONS.PAYMENTS,
    targetId: rzOrder.id,
    metadata: { amountPaise, currency: 'INR' },
  });

  return {
    orderId: rzOrder.id,
    amountPaise,
    amountInr,
    currency: 'INR' as const,
    keyId: publicKeyId,
    memberName: profileData.fullName || userData.displayName,
    memberEmail: privData?.email ?? userData.email ?? '',
    memberPhone: privData?.mobileNumber ?? userData.phoneNumber ?? '',
    reused: false,
  };
}

export async function verifyPaymentHandler(
  uid: string,
  rawInput: unknown,
  keySecret: string,
  gateway: RazorpayGateway
) {
  const parsed = verifyPaymentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid payment verification payload.');
  }
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = parsed.data;

  // 1. Server-side HMAC SHA256 verification
  const isValidSig = verifyRazorpaySignature(
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    keySecret
  );
  if (!isValidSig) {
    await writeAuditLog({
      actorUid: uid,
      actorRole: 'SYSTEM',
      action: 'PAYMENT_SIGNATURE_INVALID',
      targetCollection: COLLECTIONS.PAYMENTS,
      targetId: razorpayOrderId,
      metadata: { razorpayPaymentId },
    });
    throw new HttpsError('permission-denied', 'Invalid Razorpay payment signature.');
  }

  // 2. Fetch payment from Razorpay API to verify amount, currency, order_id, and capture status
  const rzPayment = await gateway.fetchPayment(razorpayPaymentId);
  if (rzPayment.order_id !== razorpayOrderId) {
    throw new HttpsError('invalid-argument', 'Razorpay payment does not belong to this order ID.');
  }
  if (rzPayment.currency !== 'INR') {
    throw new HttpsError('failed-precondition', `Invalid currency: ${rzPayment.currency}`);
  }
  if (rzPayment.status === 'authorized') {
    await adminDb
      .collection(COLLECTIONS.PAYMENTS)
      .doc(razorpayOrderId)
      .update({
        status: 'PENDING',
        razorpayPaymentId,
        failureReason: 'Payment authorized; awaiting final capture from Razorpay.',
        updatedAt: FieldValue.serverTimestamp(),
      });
    throw new HttpsError(
      'failed-precondition',
      'Payment is authorized but not yet captured. Awaiting capture confirmation.'
    );
  }
  if (rzPayment.status !== 'captured') {
    throw new HttpsError('failed-precondition', `Payment is not captured (status: ${rzPayment.status}).`);
  }

  const paymentRef = adminDb.collection(COLLECTIONS.PAYMENTS).doc(razorpayOrderId);
  const result = await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(paymentRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Payment order not found.');
    }
    const paymentDoc = snap.data() as PaymentDocument;

    if (paymentDoc.uid !== uid) {
      throw new HttpsError('permission-denied', 'You are not authorized to verify this payment order.');
    }
    if (rzPayment.amount !== paymentDoc.amountPaise) {
      throw new HttpsError(
        'failed-precondition',
        `Payment amount mismatch: expected ${paymentDoc.amountPaise} paise, got ${rzPayment.amount} paise.`
      );
    }

    return finalizeSuccessfulPaymentInTx({
      tx,
      paymentRef,
      paymentDoc,
      razorpayPaymentId,
      paymentMethod: rzPayment.method ?? null,
      signatureVerified: true,
      webhookVerified: false,
      webhookEventId: null,
    });
  });

  if (!result.alreadyProcessed) {
    const receiptPath = await persistReceiptArtifact(uid, result.receiptData);
    if (receiptPath) {
      await paymentRef.update({ receiptStoragePath: receiptPath });
    }
    await writeAuditLog({
      actorUid: uid,
      actorRole: 'BRIDE',
      action: 'PAYMENT_VERIFIED_SUCCESS',
      targetCollection: COLLECTIONS.PAYMENTS,
      targetId: razorpayOrderId,
      metadata: {
        razorpayPaymentId,
        matrimonyId: result.matrimonyId,
        receiptNumber: result.receiptNumber,
      },
    });
  }

  return {
    ok: true,
    status: 'SUCCESS' as const,
    matrimonyId: result.matrimonyId,
    receiptNumber: result.receiptNumber,
    receiptData: result.receiptData,
    profileStatus: 'PENDING_APPROVAL' as const,
    alreadyVerified: result.alreadyProcessed,
  };
}

export async function processRazorpayWebhookHandler(params: {
  rawBody: Buffer;
  signatureHeader: string;
  eventIdHeader?: string;
  webhookSecret: string;
}) {
  const { rawBody, signatureHeader, eventIdHeader, webhookSecret } = params;

  if (!verifyRazorpayWebhookSignature(rawBody, signatureHeader, webhookSecret)) {
    throw new HttpsError('permission-denied', 'Invalid Razorpay webhook signature.');
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
  } catch {
    throw new HttpsError('invalid-argument', 'Malformed webhook JSON payload.');
  }

  const eventName = String(payload.event ?? '');
  const paymentEntity = (
    (payload.payload as Record<string, unknown> | undefined)?.payment as
      | Record<string, unknown>
      | undefined
  )?.entity as Record<string, unknown> | undefined;
  const orderEntity = (
    (payload.payload as Record<string, unknown> | undefined)?.order as
      | Record<string, unknown>
      | undefined
  )?.entity as Record<string, unknown> | undefined;

  const orderId = String(paymentEntity?.order_id ?? orderEntity?.id ?? '');
  const paymentId = paymentEntity?.id ? String(paymentEntity.id) : '';
  const eventId =
    eventIdHeader?.trim() ||
    `${eventName}:${orderId}:${paymentId || 'no-pay-id'}:${String(payload.created_at ?? '')}`;

  const eventRef = adminDb.collection('processedWebhookEvents').doc(eventId);

  if (!orderId) {
    return { ok: true, ignored: true, reason: 'No order_id in event' };
  }

  const paymentRef = adminDb.collection(COLLECTIONS.PAYMENTS).doc(orderId);
  const eventPaymentRef = adminDb.collection(COLLECTIONS.EVENT_PAYMENTS).doc(orderId);
  let postTxReceipt: { uid: string; receipt: PaymentReceiptData } | null = null;
  let postTxEventNotice: { uid: string; eventName: string; eventRegistrationId: string; eventId: string } | null = null;

  const outcome = await adminDb.runTransaction(async (tx) => {
    const [eventSnap, paymentSnap, eventPaymentSnap] = await Promise.all([
      tx.get(eventRef),
      tx.get(paymentRef),
      tx.get(eventPaymentRef),
    ]);
    if (eventSnap.exists) {
      return { duplicateEvent: true, status: 'ALREADY_PROCESSED' };
    }
    if (!paymentSnap.exists && eventPaymentSnap.exists) {
      const evPay = eventPaymentSnap.data() as EventPaymentDocument;
      if (eventName === 'payment.captured' || eventName === 'order.paid') {
        const entityAmount = Number(paymentEntity?.amount ?? orderEntity?.amount ?? 0);
        const entityCurrency = String(paymentEntity?.currency ?? orderEntity?.currency ?? '');
        if (entityAmount !== evPay.amountPaise || entityCurrency !== 'INR') {
          throw new HttpsError('failed-precondition', 'Event webhook amount or currency mismatch.');
        }
        const finalized = await finalizeEventPaymentInTx({
          tx,
          eventPaymentRef,
          eventPaymentDoc: evPay,
          razorpayPaymentId: paymentId || evPay.razorpayPaymentId || `wh_${orderId}`,
          paymentMethod: paymentEntity?.method ? String(paymentEntity.method) : null,
          signatureVerified: evPay.razorpaySignatureVerified,
          webhookVerified: true,
          webhookEventId: eventId,
        });
        if (!finalized.alreadyProcessed) {
          postTxEventNotice = {
            uid: evPay.userUid,
            eventName: finalized.eventName,
            eventRegistrationId: finalized.eventRegistrationId,
            eventId: evPay.eventId,
          };
        }
        tx.set(eventRef, {
          eventId,
          eventName,
          orderId,
          paymentId,
          purpose: PAYMENT_PURPOSES.COMMUNITY_EVENT_REGISTRATION,
          processedAt: FieldValue.serverTimestamp(),
        });
        return { duplicateEvent: false, status: 'CAPTURED', eventRegistrationId: finalized.eventRegistrationId };
      }

      if (eventName === 'payment.failed') {
        if (evPay.paymentStatus !== 'SUCCESS') {
          tx.update(eventPaymentRef, {
            paymentStatus: 'FAILED' as PaymentStatus,
            razorpayPaymentId: paymentId || evPay.razorpayPaymentId,
            failureReason: String(paymentEntity?.error_description ?? 'Payment failed at gateway'),
            webhookVerified: true,
            webhookEventId: eventId,
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
        tx.set(eventRef, { eventId, eventName, orderId, paymentId, processedAt: FieldValue.serverTimestamp() });
        return { duplicateEvent: false, status: 'FAILED' };
      }

      if (eventName === 'refund.processed') {
        tx.update(eventPaymentRef, {
          paymentStatus: 'REFUNDED' as PaymentStatus,
          refundStatus: 'PROCESSED',
          webhookVerified: true,
          webhookEventId: eventId,
          updatedAt: FieldValue.serverTimestamp(),
        });
        tx.update(adminDb.collection(COLLECTIONS.EVENT_REGISTRATIONS).doc(evPay.registrationId), {
          paymentStatus: 'REFUNDED' as PaymentStatus,
          registrationStatus: 'REFUNDED',
          updatedAt: FieldValue.serverTimestamp(),
        });
        tx.set(eventRef, { eventId, eventName, orderId, processedAt: FieldValue.serverTimestamp() });
        return { duplicateEvent: false, status: 'REFUNDED' };
      }

      tx.set(eventRef, { eventId, eventName, orderId, ignored: true, processedAt: FieldValue.serverTimestamp() });
      return { duplicateEvent: false, status: 'IGNORED_EVENT' };
    }

    if (!paymentSnap.exists) {
      tx.set(eventRef, {
        eventId,
        eventName,
        orderId,
        ignored: true,
        processedAt: FieldValue.serverTimestamp(),
      });
      return { duplicateEvent: false, status: 'ORDER_NOT_FOUND' };
    }

    const paymentDoc = paymentSnap.data() as PaymentDocument;

    if (eventName === 'payment.captured' || eventName === 'order.paid') {
      const entityAmount = Number(paymentEntity?.amount ?? orderEntity?.amount ?? 0);
      const entityCurrency = String(paymentEntity?.currency ?? orderEntity?.currency ?? '');
      if (entityAmount !== paymentDoc.amountPaise || entityCurrency !== 'INR') {
        throw new HttpsError('failed-precondition', 'Webhook amount or currency mismatch.');
      }

      const finalized = await finalizeSuccessfulPaymentInTx({
        tx,
        paymentRef,
        paymentDoc,
        razorpayPaymentId: paymentId || paymentDoc.razorpayPaymentId || `wh_${orderId}`,
        paymentMethod: paymentEntity?.method ? String(paymentEntity.method) : null,
        signatureVerified: paymentDoc.razorpaySignatureVerified,
        webhookVerified: true,
        webhookEventId: eventId,
      });

      if (!finalized.alreadyProcessed) {
        postTxReceipt = { uid: paymentDoc.uid, receipt: finalized.receiptData };
      }

      tx.set(eventRef, {
        eventId,
        eventName,
        orderId,
        paymentId,
        processedAt: FieldValue.serverTimestamp(),
      });

      return { duplicateEvent: false, status: 'CAPTURED', matrimonyId: finalized.matrimonyId };
    }

    if (eventName === 'payment.failed') {
      if (paymentDoc.status !== 'SUCCESS') {
        tx.update(paymentRef, {
          status: 'FAILED' as PaymentStatus,
          razorpayPaymentId: paymentId || paymentDoc.razorpayPaymentId,
          failureReason: String(paymentEntity?.error_description ?? 'Payment failed at gateway'),
          webhookVerified: true,
          webhookEventId: eventId,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      tx.set(eventRef, {
        eventId,
        eventName,
        orderId,
        paymentId,
        processedAt: FieldValue.serverTimestamp(),
      });
      return { duplicateEvent: false, status: 'FAILED' };
    }

    if (eventName === 'refund.processed') {
      tx.update(paymentRef, {
        status: 'REFUNDED' as PaymentStatus,
        webhookVerified: true,
        webhookEventId: eventId,
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(eventRef, {
        eventId,
        eventName,
        orderId,
        processedAt: FieldValue.serverTimestamp(),
      });
      return { duplicateEvent: false, status: 'REFUNDED' };
    }

    tx.set(eventRef, {
      eventId,
      eventName,
      orderId,
      ignored: true,
      processedAt: FieldValue.serverTimestamp(),
    });
    return { duplicateEvent: false, status: 'IGNORED_EVENT' };
  });

  if (postTxReceipt) {
    const info = postTxReceipt as { uid: string; receipt: PaymentReceiptData };
    const receiptPath = await persistReceiptArtifact(info.uid, info.receipt);
    if (receiptPath) {
      await paymentRef.update({ receiptStoragePath: receiptPath });
    }
    await writeAuditLog({
      actorUid: 'RAZORPAY_WEBHOOK',
      actorRole: 'SYSTEM',
      action: 'PAYMENT_WEBHOOK_CAPTURED',
      targetCollection: COLLECTIONS.PAYMENTS,
      targetId: orderId,
      metadata: { eventId, eventName },
    });
  }

  if (postTxEventNotice) {
    const info = postTxEventNotice as { uid: string; eventName: string; eventRegistrationId: string; eventId: string };
    await dispatchUserNotification({
      uid: info.uid,
      type: 'EVENT_REGISTRATION_CONFIRMED',
      category: 'EVENT',
      titleEn: `Event Pass Ready: ${info.eventRegistrationId}`,
      titleTa: `நிகழ்வு நுழைவுச் சீட்டு தயார்: ${info.eventRegistrationId}`,
      bodyEn: `Payment verified for ${info.eventName}. Your QR entry pass is ready.`,
      bodyTa: `${info.eventName} கட்டணம் சரிபார்க்கப்பட்டது. உங்கள் QR நுழைவுச் சீட்டு தயார்.`,
      link: `/events/${info.eventId}`,
      dedupeKey: `event_reg_paid_${info.eventRegistrationId}`,
    });
    await writeAuditLog({
      actorUid: 'RAZORPAY_WEBHOOK',
      actorRole: 'SYSTEM',
      action: 'EVENT_PAYMENT_WEBHOOK_CAPTURED',
      targetCollection: COLLECTIONS.EVENT_PAYMENTS,
      targetId: orderId,
      metadata: { eventId, eventName, eventRegistrationId: info.eventRegistrationId },
    });
  }

  return { ok: true, ...outcome };
}

export async function getPaymentStatusHandler(uid: string, tokenRole: unknown) {
  const [profileSnap, paymentsSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.PROFILES).doc(uid).get(),
    adminDb
      .collection(COLLECTIONS.PAYMENTS)
      .where('uid', '==', uid)
      .orderBy('createdAt', 'desc')
      .limit(5)
      .get(),
  ]);

  const profile = profileSnap.exists ? (profileSnap.data() as PublicProfileDocument) : null;
  const payments = paymentsSnap.docs.map((d) => d.data() as PaymentDocument);
  const latest = payments.find((p) => p.status === 'SUCCESS') ?? payments[0] ?? null;

  return {
    role: tokenRole ?? profile?.role ?? null,
    profileStatus: profile?.status ?? 'DRAFT',
    paymentStatus: profile?.paymentStatus ?? 'UNPAID',
    matrimonyId: profile?.matrimonyId ?? latest?.matrimonyId ?? null,
    latestPayment: latest,
  };
}

export async function getPaymentHistoryHandler(
  callerUid: string,
  isAdminCaller: boolean,
  rawQuery: unknown
) {
  const parsed = paymentHistoryQuerySchema.safeParse(rawQuery ?? {});
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid query.');
  }
  const { status, search, limit, offset } = parsed.data;

  const baseRef = adminDb.collection(COLLECTIONS.PAYMENTS);
  const snap = isAdminCaller
    ? await baseRef.orderBy('createdAt', 'desc').limit(200).get()
    : await baseRef.where('uid', '==', callerUid).orderBy('createdAt', 'desc').limit(50).get();

  const allDocs = snap.docs.map((d) => d.data() as PaymentDocument);

  const summary = {
    totalRevenueInr: 0,
    successCount: 0,
    failedCount: 0,
    pendingCount: 0,
    refundedCount: 0,
  };

  for (const p of allDocs) {
    if (p.status === 'SUCCESS') {
      summary.successCount += 1;
      summary.totalRevenueInr += p.amountInr ?? 100;
    } else if (p.status === 'FAILED') {
      summary.failedCount += 1;
    } else if (p.status === 'REFUNDED') {
      summary.refundedCount += 1;
    } else {
      summary.pendingCount += 1;
    }
  }

  const needle = search?.toLowerCase() ?? '';
  const filtered = allDocs.filter((p) => {
    if (status !== 'ALL' && p.status !== status) return false;
    if (!needle) return true;
    return (
      p.razorpayOrderId.toLowerCase().includes(needle) ||
      (p.razorpayPaymentId ?? '').toLowerCase().includes(needle) ||
      (p.matrimonyId ?? '').toLowerCase().includes(needle) ||
      (p.memberName ?? '').toLowerCase().includes(needle) ||
      (p.receiptNumber ?? '').toLowerCase().includes(needle)
    );
  });

  const paged = filtered.slice(offset, offset + limit);
  return {
    items: paged,
    totalCount: filtered.length,
    summary,
  };
}

export async function generatePaymentReceiptHandler(
  callerUid: string,
  isAdminCaller: boolean,
  rawInput: unknown
) {
  const parsed = generateReceiptSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid razorpayOrderId is required.');
  }

  const paymentRef = adminDb.collection(COLLECTIONS.PAYMENTS).doc(parsed.data.razorpayOrderId);
  const snap = await paymentRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Payment record not found.');
  }
  const payment = snap.data() as PaymentDocument;

  if (!isAdminCaller && payment.uid !== callerUid) {
    throw new HttpsError('permission-denied', 'You cannot access another member’s payment receipt.');
  }
  if (payment.status !== 'SUCCESS' || !payment.receiptData) {
    throw new HttpsError('failed-precondition', 'Receipt is available only for verified successful payments.');
  }

  const html = buildReceiptHtml(payment.receiptData);
  return {
    receipt: payment.receiptData,
    receiptHtml: html,
    storagePath: payment.receiptStoragePath ?? null,
  };
}

export async function reconcilePaymentStatusHandler(
  callerUid: string,
  isAdminCaller: boolean,
  rawInput: unknown,
  gateway: RazorpayGateway
) {
  const parsed = reconcilePaymentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid razorpayOrderId is required.');
  }

  const orderId = parsed.data.razorpayOrderId;
  const paymentRef = adminDb.collection(COLLECTIONS.PAYMENTS).doc(orderId);
  const snap = await paymentRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Payment order not found.');
  }
  const existing = snap.data() as PaymentDocument;
  if (!isAdminCaller && existing.uid !== callerUid) {
    throw new HttpsError('permission-denied', 'Unauthorized payment reconciliation attempt.');
  }

  const rzPayments = await gateway.fetchOrderPayments(orderId);
  const captured = rzPayments.find(
    (p) => p.status === 'captured' && p.amount === existing.amountPaise && p.currency === 'INR'
  );

  if (captured) {
    const finalized = await adminDb.runTransaction((tx) =>
      finalizeSuccessfulPaymentInTx({
        tx,
        paymentRef,
        paymentDoc: existing,
        razorpayPaymentId: captured.id,
        paymentMethod: captured.method ?? null,
        signatureVerified: existing.razorpaySignatureVerified,
        webhookVerified: true,
        webhookEventId: 'MANUAL_RECONCILIATION',
      })
    );

    if (!finalized.alreadyProcessed) {
      const receiptPath = await persistReceiptArtifact(existing.uid, finalized.receiptData);
      if (receiptPath) {
        await paymentRef.update({ receiptStoragePath: receiptPath });
      }
      await writeAuditLog({
        actorUid: callerUid,
        actorRole: isAdminCaller ? 'ADMIN' : 'BRIDE',
        action: 'PAYMENT_RECONCILED_SUCCESS',
        targetCollection: COLLECTIONS.PAYMENTS,
        targetId: orderId,
        metadata: { razorpayPaymentId: captured.id, matrimonyId: finalized.matrimonyId },
      });
    }

    return { ok: true, status: 'SUCCESS' as const, matrimonyId: finalized.matrimonyId };
  }

  const failed = rzPayments.find((p) => p.status === 'failed');
  if (failed && existing.status !== 'SUCCESS') {
    await paymentRef.update({
      status: 'FAILED',
      razorpayPaymentId: failed.id,
      failureReason: failed.error_description ?? 'Payment failed at Razorpay',
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { ok: true, status: 'FAILED' as const, matrimonyId: null };
  }

  return { ok: true, status: existing.status, matrimonyId: existing.matrimonyId };
}

export async function finalizeEventPaymentInTx(params: {
  tx: FirebaseFirestore.Transaction;
  eventPaymentRef: FirebaseFirestore.DocumentReference;
  eventPaymentDoc: EventPaymentDocument;
  razorpayPaymentId: string;
  paymentMethod: string | null;
  signatureVerified: boolean;
  webhookVerified: boolean;
  webhookEventId: string | null;
}) {
  const {
    tx,
    eventPaymentRef,
    eventPaymentDoc,
    razorpayPaymentId,
    paymentMethod,
    signatureVerified,
    webhookVerified,
    webhookEventId,
  } = params;

  const regRef = adminDb.collection(COLLECTIONS.EVENT_REGISTRATIONS).doc(eventPaymentDoc.registrationId);
  const regSnap = await tx.get(regRef);
  if (!regSnap.exists) {
    throw new HttpsError('not-found', 'Event registration not found.');
  }
  const reg = regSnap.data() as EventRegistrationDocument;

  if (eventPaymentDoc.paymentStatus === 'SUCCESS' && reg.eventRegistrationId) {
    if (webhookVerified && !eventPaymentDoc.webhookVerified) {
      tx.update(eventPaymentRef, {
        webhookVerified: true,
        webhookEventId: webhookEventId ?? eventPaymentDoc.webhookEventId ?? null,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    return {
      alreadyProcessed: true,
      eventRegistrationId: reg.eventRegistrationId,
      qrTokenReference: reg.qrTokenReference ?? '',
      receiptNumber: eventPaymentDoc.receiptNumber ?? '',
      eventName: reg.eventName,
      userUid: reg.userUid,
      registration: reg,
      qrToken: reg.qrTokenReference ?? '',
    };
  }

  const eventRegistrationId = reg.eventRegistrationId ?? (await allocateEventRegistrationIdInTransaction(tx));
  const receiptNumber = eventPaymentDoc.receiptNumber ?? (await allocateEventReceiptNumberInTransaction(tx));
  const qrToken = signEventQrPayload({
    eid: reg.eventId,
    rid: reg.registrationId,
    erid: eventRegistrationId,
  });
  const qrTokenReference = reg.qrTokenReference ?? qrToken;

  tx.update(eventPaymentRef, {
    paymentStatus: 'SUCCESS' as PaymentStatus,
    razorpayPaymentId,
    receiptNumber,
    paymentMethod: paymentMethod ?? eventPaymentDoc.paymentMethod ?? null,
    razorpaySignatureVerified: signatureVerified || eventPaymentDoc.razorpaySignatureVerified,
    webhookVerified: webhookVerified || eventPaymentDoc.webhookVerified,
    webhookEventId: webhookEventId ?? eventPaymentDoc.webhookEventId ?? null,
    failureReason: null,
    verifiedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  tx.update(regRef, {
    eventRegistrationId,
    qrTokenReference,
    paymentStatus: 'SUCCESS' as PaymentStatus,
    paymentId: eventPaymentDoc.paymentId,
    registrationStatus: reg.registrationStatus === 'CHECKED_IN' ? 'CHECKED_IN' : 'CONFIRMED',
    updatedAt: FieldValue.serverTimestamp(),
  });

  return {
    alreadyProcessed: false,
    eventRegistrationId,
    qrTokenReference,
    qrToken,
    receiptNumber,
    eventName: reg.eventName,
    userUid: reg.userUid,
    registration: {
      ...reg,
      eventRegistrationId,
      qrTokenReference,
      paymentStatus: 'SUCCESS' as PaymentStatus,
      paymentId: eventPaymentDoc.paymentId,
      registrationStatus: 'CONFIRMED' as const,
    },
  };
}

export async function createEventPaymentOrderHandler(
  uid: string,
  rawInput: unknown,
  publicKeyId: string,
  gateway: RazorpayGateway
) {
  const parsed = createEventPaymentOrderSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid registrationId is required.');
  }
  const { registrationId } = parsed.data;

  const [userSnap, privateSnap, regSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.USERS).doc(uid).get(),
    adminDb.collection(COLLECTIONS.PROFILE_PRIVATE).doc(uid).get(),
    adminDb.collection(COLLECTIONS.EVENT_REGISTRATIONS).doc(registrationId).get(),
  ]);

  if (!userSnap.exists || !regSnap.exists) {
    throw new HttpsError('not-found', 'Event registration record not found.');
  }
  const userData = userSnap.data() as UserDocument;
  const regDoc = regSnap.data() as EventRegistrationDocument;

  if (regDoc.userUid !== uid) {
    throw new HttpsError('permission-denied', 'You cannot initiate payment for another member’s event registration.');
  }
  if (regDoc.paymentStatus === 'SUCCESS') {
    throw new HttpsError('already-exists', 'Event registration payment has already been completed.');
  }
  if (regDoc.totalAmountInr <= 0) {
    throw new HttpsError('failed-precondition', 'Free events do not require Razorpay payment.');
  }

  const amountInr = regDoc.totalAmountInr;
  const amountPaise = Math.round(amountInr * 100);

  const existingSnap = await adminDb
    .collection(COLLECTIONS.EVENT_PAYMENTS)
    .where('userUid', '==', uid)
    .orderBy('createdAt', 'desc')
    .limit(10)
    .get();

  const matchingActive = existingSnap.docs
    .map((d) => d.data() as EventPaymentDocument)
    .find(
      (p) =>
        p.registrationId === registrationId &&
        (p.paymentStatus === 'CREATED' || p.paymentStatus === 'PENDING') &&
        p.amountPaise === amountPaise
    );

  const privData = privateSnap.exists ? (privateSnap.data() as ProfilePrivateDocument) : null;

  if (matchingActive) {
    return {
      orderId: matchingActive.razorpayOrderId,
      amountPaise: matchingActive.amountPaise,
      amountInr: matchingActive.amountInr,
      currency: 'INR' as const,
      keyId: publicKeyId,
      purpose: PAYMENT_PURPOSES.COMMUNITY_EVENT_REGISTRATION,
      eventName: regDoc.eventName,
      memberName: regDoc.participantDetails.fullName || userData.displayName,
      memberEmail: privData?.email ?? userData.email ?? '',
      memberPhone: privData?.mobileNumber ?? userData.phoneNumber ?? '',
      reused: true,
    };
  }

  const shortReceipt = `evt_${registrationId.slice(0, 12)}_${Date.now()}`.slice(0, 40);
  const rzOrder = await gateway.createOrder({
    amountPaise,
    currency: 'INR',
    receipt: shortReceipt,
    notes: {
      uid,
      purpose: PAYMENT_PURPOSES.COMMUNITY_EVENT_REGISTRATION,
      eventId: regDoc.eventId,
      registrationId,
    },
  });

  const payDoc: Omit<EventPaymentDocument, 'createdAt' | 'verifiedAt' | 'updatedAt'> & {
    createdAt: FirebaseFirestore.FieldValue;
    verifiedAt: null;
    updatedAt: FirebaseFirestore.FieldValue;
  } = {
    paymentId: rzOrder.id,
    orderId: rzOrder.id,
    razorpayOrderId: rzOrder.id,
    razorpayPaymentId: null,
    userUid: uid,
    matrimonyId: regDoc.matrimonyId,
    eventId: regDoc.eventId,
    registrationId,
    paymentPurpose: PAYMENT_PURPOSES.COMMUNITY_EVENT_REGISTRATION,
    amountInr,
    amountPaise,
    currency: 'INR',
    paymentStatus: 'CREATED',
    razorpaySignatureVerified: false,
    webhookVerified: false,
    webhookEventId: null,
    receiptNumber: null,
    paymentMethod: null,
    failureReason: null,
    refundStatus: 'NONE',
    refundAmount: null,
    refundReference: null,
    refundReason: null,
    createdAt: FieldValue.serverTimestamp(),
    verifiedAt: null,
    updatedAt: FieldValue.serverTimestamp(),
  };

  await adminDb.collection(COLLECTIONS.EVENT_PAYMENTS).doc(rzOrder.id).set(payDoc);
  await adminDb.collection(COLLECTIONS.EVENT_REGISTRATIONS).doc(registrationId).update({
    paymentId: rzOrder.id,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await writeAuditLog({
    actorUid: uid,
    actorRole: userData.role,
    action: 'EVENT_PAYMENT_ORDER_CREATED',
    targetCollection: COLLECTIONS.EVENT_PAYMENTS,
    targetId: rzOrder.id,
    metadata: {
      eventId: regDoc.eventId,
      registrationId,
      amountPaise,
      purpose: PAYMENT_PURPOSES.COMMUNITY_EVENT_REGISTRATION,
    },
  });

  return {
    orderId: rzOrder.id,
    amountPaise,
    amountInr,
    currency: 'INR' as const,
    keyId: publicKeyId,
    purpose: PAYMENT_PURPOSES.COMMUNITY_EVENT_REGISTRATION,
    eventName: regDoc.eventName,
    memberName: regDoc.participantDetails.fullName || userData.displayName,
    memberEmail: privData?.email ?? userData.email ?? '',
    memberPhone: privData?.mobileNumber ?? userData.phoneNumber ?? '',
    reused: false,
  };
}

export async function verifyEventPaymentHandler(
  uid: string,
  rawInput: unknown,
  keySecret: string,
  gateway: RazorpayGateway
) {
  const parsed = verifyPaymentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid Razorpay order, payment ID, and signature are required.');
  }
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = parsed.data;

  const signatureOk = verifyRazorpaySignature(
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    keySecret
  );

  if (!signatureOk) {
    throw new HttpsError('permission-denied', 'Payment signature verification failed.');
  }

  const rzPayment = await gateway.fetchPayment(razorpayPaymentId);
  if (rzPayment.order_id !== razorpayOrderId) {
    throw new HttpsError('permission-denied', 'Payment ID does not match Razorpay order ID.');
  }
  if (rzPayment.currency !== 'INR') {
    throw new HttpsError('failed-precondition', 'Unsupported payment currency.');
  }
  if (rzPayment.status !== 'captured') {
    throw new HttpsError('failed-precondition', `Event payment is not captured yet (status: ${rzPayment.status}).`);
  }

  const paymentRef = adminDb.collection(COLLECTIONS.EVENT_PAYMENTS).doc(razorpayOrderId);
  const result = await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(paymentRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Event payment order not found.');
    }
    const payDoc = snap.data() as EventPaymentDocument;
    if (payDoc.userUid !== uid) {
      throw new HttpsError('permission-denied', 'You are not authorized to verify this event payment.');
    }
    if (payDoc.paymentPurpose !== PAYMENT_PURPOSES.COMMUNITY_EVENT_REGISTRATION) {
      throw new HttpsError('failed-precondition', 'Order purpose mismatch.');
    }
    if (rzPayment.amount !== payDoc.amountPaise) {
      throw new HttpsError('failed-precondition', 'Event payment amount mismatch.');
    }

    return finalizeEventPaymentInTx({
      tx,
      eventPaymentRef: paymentRef,
      eventPaymentDoc: payDoc,
      razorpayPaymentId,
      paymentMethod: rzPayment.method ?? null,
      signatureVerified: true,
      webhookVerified: false,
      webhookEventId: null,
    });
  });

  if (!result.alreadyProcessed) {
    await dispatchUserNotification({
      uid,
      type: 'EVENT_REGISTRATION_CONFIRMED',
      category: 'EVENT',
      titleEn: `Event Pass Ready: ${result.eventRegistrationId}`,
      titleTa: `நிகழ்வு நுழைவுச் சீட்டு தயார்: ${result.eventRegistrationId}`,
      bodyEn: `Your registration (${result.eventRegistrationId}) for ${result.registration.eventName} is confirmed.`,
      bodyTa: `${result.registration.eventName} நிகழ்விற்கான உங்கள் பதிவு (${result.eventRegistrationId}) உறுதி செய்யப்பட்டது.`,
      link: `/events/${result.registration.eventId}`,
      dedupeKey: `event_reg_paid_${result.eventRegistrationId}`,
    });

    await writeAuditLog({
      actorUid: uid,
      actorRole: 'BRIDE',
      action: 'EVENT_PAYMENT_VERIFIED_SUCCESS',
      targetCollection: COLLECTIONS.EVENT_PAYMENTS,
      targetId: razorpayOrderId,
      metadata: {
        razorpayPaymentId,
        eventId: result.registration.eventId,
        registrationId: result.registration.registrationId,
        eventRegistrationId: result.eventRegistrationId,
        receiptNumber: result.receiptNumber,
      },
    });
  }

  return {
    ok: true,
    status: 'SUCCESS' as const,
    eventRegistrationId: result.eventRegistrationId,
    receiptNumber: result.receiptNumber,
    qrToken: result.qrToken ?? null,
    registration: result.registration,
    alreadyVerified: result.alreadyProcessed,
  };
}
