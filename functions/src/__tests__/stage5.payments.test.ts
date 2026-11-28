import crypto from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpsError } from 'firebase-functions/v2/https';

const store = {
  users: new Map<string, Record<string, unknown>>(),
  profiles: new Map<string, Record<string, unknown>>(),
  profilePrivate: new Map<string, Record<string, unknown>>(),
  payments: new Map<string, Record<string, unknown>>(),
  counters: new Map<string, Record<string, unknown>>(),
  notifications: new Map<string, Record<string, unknown>>(),
  processedWebhookEvents: new Map<string, Record<string, unknown>>(),
  appSettings: new Map<string, Record<string, unknown>>(),
  auditLogs: new Map<string, Record<string, unknown>>(),
};

function getMap(col: string) {
  switch (col) {
    case 'users':
      return store.users;
    case 'profiles':
      return store.profiles;
    case 'profilePrivate':
      return store.profilePrivate;
    case 'payments':
      return store.payments;
    case 'counters':
      return store.counters;
    case 'notifications':
      return store.notifications;
    case 'processedWebhookEvents':
      return store.processedWebhookEvents;
    case 'appSettings':
      return store.appSettings;
    default:
      return store.auditLogs;
  }
}

function makeDocRef(col: string, id: string) {
  return {
    id,
    col,
    async get() {
      const data = getMap(col).get(id);
      return {
        exists: Boolean(data),
        data: () => data,
        ref: makeDocRef(col, id),
      };
    },
    async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
      const map = getMap(col);
      const prev = opts?.merge ? map.get(id) ?? {} : {};
      map.set(id, { ...prev, ...data });
    },
    async update(data: Record<string, unknown>) {
      const map = getMap(col);
      const prev = map.get(id);
      if (!prev) throw new Error(`Doc ${col}/${id} not found`);
      map.set(id, { ...prev, ...data });
    },
  };
}

function makeQuery(col: string) {
  const filters: Array<{ field: string; op: string; val: unknown }> = [];
  let maxLimit = 200;
  const q = {
    where(field: string, op: string, val: unknown) {
      filters.push({ field, op, val });
      return q;
    },
    orderBy() {
      return q;
    },
    limit(n: number) {
      maxLimit = n;
      return q;
    },
    async get() {
      const all = Array.from(getMap(col).values());
      const matched = all
        .filter((doc) =>
          filters.every((f) => {
            if (f.op === '==') return doc[f.field] === f.val;
            if (f.op === 'in' && Array.isArray(f.val)) return f.val.includes(doc[f.field]);
            return true;
          })
        )
        .slice(0, maxLimit);
      return {
        empty: matched.length === 0,
        docs: matched.map((d) => ({ data: () => d })),
      };
    },
  };
  return q;
}

let txQueue: Promise<unknown> = Promise.resolve();

vi.mock('../config/firebase', () => ({
  FieldValue: { serverTimestamp: () => 'SERVER_TIMESTAMP' },
  Timestamp: { now: () => 'NOW' },
  adminDb: {
    collection: (col: string) => {
      const q = makeQuery(col);
      return {
        ...q,
        doc: (id?: string) => makeDocRef(col, id ?? `auto-${getMap(col).size + 1}`),
      };
    },
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const run = txQueue.then(() => {
        const tx = {
          get: (ref: ReturnType<typeof makeDocRef>) => ref.get(),
          set: (
            ref: ReturnType<typeof makeDocRef>,
            data: Record<string, unknown>,
            opts?: { merge?: boolean }
          ) => ref.set(data, opts),
          update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) =>
            ref.update(data),
        };
        return fn(tx);
      });
      txQueue = run.catch(() => undefined);
      return run;
    },
  },
  adminStorage: {
    bucket: () => ({
      file: () => ({
        save: async () => undefined,
      }),
    }),
  },
  adminAuth: {},
  adminMessaging: {},
}));

import {
  createPaymentOrderHandler,
  generatePaymentReceiptHandler,
  getPaymentHistoryHandler,
  processRazorpayWebhookHandler,
  reconcilePaymentStatusHandler,
  verifyPaymentHandler,
  type RazorpayGateway,
} from '../payments/paymentService';

const TEST_KEY_SECRET = 'rzp_test_secret_1234567890';
const TEST_WEBHOOK_SECRET = 'whsec_test_1234567890';

function signPayment(orderId: string, paymentId: string, secret = TEST_KEY_SECRET): string {
  return crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
}

function signWebhook(body: Buffer, secret = TEST_WEBHOOK_SECRET): string {
  return crypto.createHmac('sha256', secret).update(body).digest('hex');
}

describe('Stage 5 Razorpay Payment Integration', () => {
  let mockGateway: RazorpayGateway;

  beforeEach(() => {
    Object.values(store).forEach((m) => m.clear());

    store.users.set('uid-bride', {
      uid: 'uid-bride',
      role: 'BRIDE',
      displayName: 'Kaviya S',
      email: 'kaviya@example.com',
      phoneNumber: '+919876543210',
      accountStatus: 'ACTIVE',
    });
    store.users.set('uid-other', {
      uid: 'uid-other',
      role: 'GROOM',
      displayName: 'Other Member',
      accountStatus: 'ACTIVE',
    });
    store.users.set('uid-suspended', {
      uid: 'uid-suspended',
      role: 'GROOM',
      displayName: 'Suspended Member',
      accountStatus: 'SUSPENDED',
    });

    store.profiles.set('uid-bride', {
      uid: 'uid-bride',
      role: 'BRIDE',
      fullName: 'Kaviya S',
      status: 'PENDING_PAYMENT',
      paymentStatus: 'UNPAID',
      matrimonyId: null,
      isDiscoverable: false,
    });
    store.profilePrivate.set('uid-bride', {
      uid: 'uid-bride',
      email: 'kaviya@example.com',
      mobileNumber: '9876543210',
    });

    mockGateway = {
      createOrder: vi.fn(async ({ amountPaise, currency }) => ({
        id: 'order_TEST_001',
        amount: amountPaise,
        currency,
        status: 'created',
      })),
      fetchPayment: vi.fn(async (paymentId: string) => ({
        id: paymentId,
        order_id: 'order_TEST_001',
        amount: 10000,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
      })),
      fetchOrderPayments: vi.fn(async () => [
        {
          id: 'pay_TEST_RECON_001',
          order_id: 'order_TEST_001',
          amount: 10000,
          currency: 'INR',
          status: 'captured',
          method: 'upi',
        },
      ]),
    };
  });

  it('creates server-priced ₹100 order and reuses active CREATED order', async () => {
    const o1 = await createPaymentOrderHandler('uid-bride', 'rzp_test_pub', mockGateway);
    expect(o1.orderId).toBe('order_TEST_001');
    expect(o1.amountPaise).toBe(10000);
    expect(o1.currency).toBe('INR');
    expect(o1.reused).toBe(false);

    // Calling again reuses active order without creating duplicate
    const o2 = await createPaymentOrderHandler('uid-bride', 'rzp_test_pub', mockGateway);
    expect(o2.reused).toBe(true);
    expect(mockGateway.createOrder).toHaveBeenCalledTimes(1);
  });

  it('verifies valid signature, transitions to PENDING_APPROVAL, assigns Matrimony ID, and generates receipt idempotently', async () => {
    await createPaymentOrderHandler('uid-bride', 'rzp_test_pub', mockGateway);

    const sig = signPayment('order_TEST_001', 'pay_TEST_001');
    const verified = await verifyPaymentHandler(
      'uid-bride',
      {
        razorpayOrderId: 'order_TEST_001',
        razorpayPaymentId: 'pay_TEST_001',
        razorpaySignature: sig,
      },
      TEST_KEY_SECRET,
      mockGateway
    );

    expect(verified.status).toBe('SUCCESS');
    expect(verified.profileStatus).toBe('PENDING_APPROVAL');
    expect(verified.matrimonyId).toMatch(/^TM\d{4}00001$/);
    expect(verified.receiptNumber).toMatch(/^RCPT-\d{4}-00001$/);
    expect(store.profiles.get('uid-bride')?.paymentStatus).toBe('PAID');
    expect(store.profiles.get('uid-bride')?.status).toBe('PENDING_APPROVAL');
    expect(store.profiles.get('uid-bride')?.isDiscoverable).toBe(false);

    // Duplicate verification call is idempotent and does not allocate a second Matrimony ID
    const second = await verifyPaymentHandler(
      'uid-bride',
      {
        razorpayOrderId: 'order_TEST_001',
        razorpayPaymentId: 'pay_TEST_001',
        razorpaySignature: sig,
      },
      TEST_KEY_SECRET,
      mockGateway
    );
    expect(second.alreadyVerified).toBe(true);
    expect(second.matrimonyId).toBe(verified.matrimonyId);

    // Receipt generation succeeds for owner and blocks other users
    const receiptRes = await generatePaymentReceiptHandler('uid-bride', false, {
      razorpayOrderId: 'order_TEST_001',
    });
    expect(receiptRes.receipt.matrimonyId).toBe(verified.matrimonyId);
    expect(receiptRes.receiptHtml).toContain(verified.receiptNumber);

    await expect(
      generatePaymentReceiptHandler('uid-other', false, { razorpayOrderId: 'order_TEST_001' })
    ).rejects.toThrowError(/cannot access another/);
  });

  it('rejects invalid signatures, wrong order ID, wrong amount, wrong currency, and unauthorized caller', async () => {
    await createPaymentOrderHandler('uid-bride', 'rzp_test_pub', mockGateway);

    // Invalid signature
    await expect(
      verifyPaymentHandler(
        'uid-bride',
        {
          razorpayOrderId: 'order_TEST_001',
          razorpayPaymentId: 'pay_TEST_001',
          razorpaySignature: '0'.repeat(64),
        },
        TEST_KEY_SECRET,
        mockGateway
      )
    ).rejects.toThrowError(/Invalid Razorpay payment signature/);

    // Unauthorized user claiming uid-bride's order
    const validSig = signPayment('order_TEST_001', 'pay_TEST_001');
    await expect(
      verifyPaymentHandler(
        'uid-other',
        {
          razorpayOrderId: 'order_TEST_001',
          razorpayPaymentId: 'pay_TEST_001',
          razorpaySignature: validSig,
        },
        TEST_KEY_SECRET,
        mockGateway
      )
    ).rejects.toThrowError(/not authorized/);

    // Wrong order ID returned from Razorpay payment entity
    (mockGateway.fetchPayment as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      id: 'pay_TEST_001',
      order_id: 'order_WRONG_999',
      amount: 10000,
      currency: 'INR',
      status: 'captured',
    });
    await expect(
      verifyPaymentHandler(
        'uid-bride',
        {
          razorpayOrderId: 'order_TEST_001',
          razorpayPaymentId: 'pay_TEST_001',
          razorpaySignature: validSig,
        },
        TEST_KEY_SECRET,
        mockGateway
      )
    ).rejects.toThrowError(/does not belong to this order ID/);

    // Wrong amount (100 paise instead of 10000 paise)
    (mockGateway.fetchPayment as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      id: 'pay_TEST_001',
      order_id: 'order_TEST_001',
      amount: 100,
      currency: 'INR',
      status: 'captured',
    });
    await expect(
      verifyPaymentHandler(
        'uid-bride',
        {
          razorpayOrderId: 'order_TEST_001',
          razorpayPaymentId: 'pay_TEST_001',
          razorpaySignature: validSig,
        },
        TEST_KEY_SECRET,
        mockGateway
      )
    ).rejects.toThrowError(/amount mismatch/);

    // Wrong currency
    (mockGateway.fetchPayment as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      id: 'pay_TEST_001',
      order_id: 'order_TEST_001',
      amount: 10000,
      currency: 'USD',
      status: 'captured',
    });
    await expect(
      verifyPaymentHandler(
        'uid-bride',
        {
          razorpayOrderId: 'order_TEST_001',
          razorpayPaymentId: 'pay_TEST_001',
          razorpaySignature: validSig,
        },
        TEST_KEY_SECRET,
        mockGateway
      )
    ).rejects.toThrowError(/Invalid currency/);

    // Authorized-only payment must NOT be treated as CAPTURED/SUCCESS
    (mockGateway.fetchPayment as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      id: 'pay_TEST_001',
      order_id: 'order_TEST_001',
      amount: 10000,
      currency: 'INR',
      status: 'authorized',
    });
    await expect(
      verifyPaymentHandler(
        'uid-bride',
        {
          razorpayOrderId: 'order_TEST_001',
          razorpayPaymentId: 'pay_TEST_001',
          razorpaySignature: validSig,
        },
        TEST_KEY_SECRET,
        mockGateway
      )
    ).rejects.toThrowError(/not yet captured/);
    expect(store.payments.get('order_TEST_001')?.status).toBe('PENDING');
    expect(store.profiles.get('uid-bride')?.status).toBe('PENDING_PAYMENT');
  });

  it('prevents suspended accounts from paying or activating registration', async () => {
    store.profiles.set('uid-suspended', {
      uid: 'uid-suspended',
      role: 'GROOM',
      fullName: 'Suspended',
      status: 'PENDING_PAYMENT',
      paymentStatus: 'UNPAID',
    });
    await expect(
      createPaymentOrderHandler('uid-suspended', 'rzp_test_pub', mockGateway)
    ).rejects.toThrowError(HttpsError);
  });

  it('handles verified Razorpay webhooks (failed, captured, and duplicate webhook idempotency)', async () => {
    await createPaymentOrderHandler('uid-bride', 'rzp_test_pub', mockGateway);

    // 1. Invalid webhook signature rejected
    const badRaw = Buffer.from(JSON.stringify({ event: 'payment.captured' }), 'utf8');
    await expect(
      processRazorpayWebhookHandler({
        rawBody: badRaw,
        signatureHeader: 'invalid_sig',
        webhookSecret: TEST_WEBHOOK_SECRET,
      })
    ).rejects.toThrowError(/Invalid Razorpay webhook signature/);

    // 2. payment.failed leaves profile eligible for retry (PENDING_PAYMENT)
    const failBody = Buffer.from(
      JSON.stringify({
        event: 'payment.failed',
        payload: {
          payment: {
            entity: {
              id: 'pay_FAIL_001',
              order_id: 'order_TEST_001',
              amount: 10000,
              currency: 'INR',
              error_description: 'UPI declined',
            },
          },
        },
      }),
      'utf8'
    );
    const failRes = await processRazorpayWebhookHandler({
      rawBody: failBody,
      signatureHeader: signWebhook(failBody),
      eventIdHeader: 'evt_fail_1',
      webhookSecret: TEST_WEBHOOK_SECRET,
    });
    expect(failRes.status).toBe('FAILED');
    expect(store.profiles.get('uid-bride')?.status).toBe('PENDING_PAYMENT');

    // 3. payment.captured transitions profile & allocates Matrimony ID
    const capBody = Buffer.from(
      JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_CAP_001',
              order_id: 'order_TEST_001',
              amount: 10000,
              currency: 'INR',
              method: 'upi',
            },
          },
        },
      }),
      'utf8'
    );
    const capSig = signWebhook(capBody);
    const capRes = await processRazorpayWebhookHandler({
      rawBody: capBody,
      signatureHeader: capSig,
      eventIdHeader: 'evt_cap_1',
      webhookSecret: TEST_WEBHOOK_SECRET,
    });
    expect(capRes.status).toBe('CAPTURED');
    expect(store.profiles.get('uid-bride')?.status).toBe('PENDING_APPROVAL');

    // 4. Duplicate webhook with same event ID is ignored idempotently
    const dupRes = await processRazorpayWebhookHandler({
      rawBody: capBody,
      signatureHeader: capSig,
      eventIdHeader: 'evt_cap_1',
      webhookSecret: TEST_WEBHOOK_SECRET,
    });
    expect(dupRes.duplicateEvent).toBe(true);
    expect(dupRes.status).toBe('ALREADY_PROCESSED');
  });

  it('reconciles pending payment via Razorpay API and returns admin payment history summary', async () => {
    await createPaymentOrderHandler('uid-bride', 'rzp_test_pub', mockGateway);
    const recon = await reconcilePaymentStatusHandler('admin-1', true, {
      razorpayOrderId: 'order_TEST_001',
    }, mockGateway);

    expect(recon.status).toBe('SUCCESS');
    expect(recon.matrimonyId).toMatch(/^TM\d{4}00001$/);

    const history = await getPaymentHistoryHandler('admin-1', true, { status: 'SUCCESS' });
    expect(history.summary.totalRevenueInr).toBe(100);
    expect(history.summary.successCount).toBe(1);
    expect(history.items.length).toBe(1);
  });
});
