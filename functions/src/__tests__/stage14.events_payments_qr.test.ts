import crypto from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let seqCounter = 0;

const store = {
  users: new Map<string, Record<string, unknown>>(),
  admins: new Map<string, Record<string, unknown>>(),
  profiles: new Map<string, Record<string, unknown>>(),
  profilePrivate: new Map<string, Record<string, unknown>>(),
  payments: new Map<string, Record<string, unknown>>(),
  events: new Map<string, Record<string, unknown>>(),
  eventRegistrations: new Map<string, Record<string, unknown>>(),
  eventPayments: new Map<string, Record<string, unknown>>(),
  eventCheckIns: new Map<string, Record<string, unknown>>(),
  counters: new Map<string, Record<string, unknown>>(),
  notifications: new Map<string, Record<string, unknown>>(),
  notificationPreferences: new Map<string, Record<string, unknown>>(),
  processedWebhookEvents: new Map<string, Record<string, unknown>>(),
  auditLogs: new Map<string, Record<string, unknown>>(),
};

function getMap(col: string) {
  const m = (store as Record<string, Map<string, Record<string, unknown>>>)[col];
  if (!m) {
    const fallback = new Map<string, Record<string, unknown>>();
    (store as Record<string, Map<string, Record<string, unknown>>>)[col] = fallback;
    return fallback;
  }
  return m;
}

function makeDocRef(col: string, providedId?: string) {
  const id = providedId ?? `evdoc_${++seqCounter}`;
  return {
    id,
    col,
    async get() {
      const data = getMap(col).get(id);
      return { exists: Boolean(data), data: () => data, id, ref: makeDocRef(col, id) };
    },
    async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
      const map = getMap(col);
      const prev = opts?.merge ? map.get(id) ?? {} : {};
      map.set(id, { ...prev, ...data });
    },
    async update(data: Record<string, unknown>) {
      const map = getMap(col);
      const prev = map.get(id);
      if (!prev) throw new Error(`Missing doc ${col}/${id} for update`);
      map.set(id, { ...prev, ...data });
    },
  };
}

function makeQuery(col: string) {
  const filters: Array<{ field: string; op: string; val: unknown }> = [];
  let sortField: string | null = null;
  let sortDir: 'asc' | 'desc' = 'asc';
  let maxLimit = 200;

  const q = {
    where(field: string, op: string, val: unknown) {
      filters.push({ field, op, val });
      return q;
    },
    orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
      sortField = field;
      sortDir = dir;
      return q;
    },
    limit(n: number) {
      maxLimit = n;
      return q;
    },
    async get() {
      const entries = Array.from(getMap(col).entries()).filter(([, doc]) =>
        filters.every((f) => {
          if (f.op === '==') return doc[f.field] === f.val;
          if (f.op === 'in' && Array.isArray(f.val)) return f.val.includes(doc[f.field]);
          return true;
        })
      );
      if (sortField) {
        entries.sort((a, b) => {
          const av = String(a[1][sortField!] ?? '');
          const bv = String(b[1][sortField!] ?? '');
          return sortDir === 'desc' ? bv.localeCompare(av) : av.localeCompare(bv);
        });
      }
      const sliced = entries.slice(0, maxLimit);
      return {
        empty: sliced.length === 0,
        size: sliced.length,
        docs: sliced.map(([id, data]) => ({
          id,
          exists: true,
          data: () => data,
          ref: makeDocRef(col, id),
        })),
      };
    },
  };
  return q;
}

vi.mock('../config/firebase', () => ({
  FieldValue: {
    serverTimestamp: () => new Date().toISOString(),
  },
  adminStorage: {
    bucket: () => ({
      name: 'test-bucket',
      file: () => ({ save: vi.fn(async () => {}) }),
    }),
  },
  adminMessaging: {
    sendEachForMulticast: vi.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })),
  },
  adminDb: {
    collection: (col: string) => ({
      doc: (id?: string) => makeDocRef(col, id),
      where: (field: string, op: string, val: unknown) => makeQuery(col).where(field, op, val),
      orderBy: (field: string, dir?: 'asc' | 'desc') => makeQuery(col).orderBy(field, dir),
      limit: (n: number) => makeQuery(col).limit(n),
    }),
    async runTransaction<T>(
      fn: (tx: {
        get: (ref: ReturnType<typeof makeDocRef>) => ReturnType<ReturnType<typeof makeDocRef>['get']>;
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>, opts?: { merge?: boolean }) => void;
        update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => void;
      }) => Promise<T>
    ) {
      const tx = {
        get: (ref: ReturnType<typeof makeDocRef>) => ref.get(),
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>, opts?: { merge?: boolean }) => {
          const map = getMap(ref.col);
          const prev = opts?.merge ? map.get(ref.id) ?? {} : {};
          map.set(ref.id, { ...prev, ...data });
        },
        update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => {
          const map = getMap(ref.col);
          const prev = map.get(ref.id);
          if (!prev) throw new Error(`Missing doc ${ref.col}/${ref.id} in tx.update`);
          map.set(ref.id, { ...prev, ...data });
        },
      };
      return fn(tx);
    },
  },
}));

import {
  cancelEventHandler,
  cancelEventRegistrationHandler,
  checkInParticipantHandler,
  createEventHandler,
  createEventRegistrationHandler,
  exportEventParticipantsHandler,
  generateEventPassHandler,
  getEventRevenueReportHandler,
  getUpcomingEventsHandler,
  postponeEventHandler,
  processEventRefundHandler,
  publishEventHandler,
  verifyEventQRCodeHandler,
} from '../events/eventService';
import {
  createEventPaymentOrderHandler,
  processRazorpayWebhookHandler,
  verifyEventPaymentHandler,
} from '../payments/paymentService';
import {
  createServerNotification,
  dispatchUserNotification,
  updateNotificationPreferencesHandler,
} from '../notifications/notificationService';

function signPayment(orderId: string, paymentId: string, secret: string) {
  return crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
}

describe('Stage 14 – Community Events, ₹50 Razorpay Isolation, QR Check-In & Notifications', () => {
  const keySecret = 'rzp_test_event_secret';
  const webhookSecret = 'whsec_test_event_secret';

  const mockGateway = {
    createOrder: vi.fn(async ({ amountPaise }: { amountPaise: number }) => ({
      id: `order_evt_${++seqCounter}`,
      amount: amountPaise,
      currency: 'INR',
      status: 'created',
    })),
    fetchPayment: vi.fn(async (paymentId: string) => ({
      id: paymentId,
      order_id: Array.from(store.eventPayments.keys())[0] ?? 'order_evt_1',
      amount: 5000,
      currency: 'INR',
      status: 'captured',
      method: 'upi',
    })),
    fetchOrderPayments: vi.fn(async () => []),
  };

  beforeEach(() => {
    seqCounter = 0;
    Object.values(store).forEach((m) => m.clear());
    process.env.EVENT_QR_SIGNING_SECRET = 'test_event_qr_hmac_secret_2026';

    store.users.set('admin_1', { uid: 'admin_1', role: 'ADMIN', accountStatus: 'ACTIVE' });
    store.users.set('bride_1', {
      uid: 'bride_1',
      role: 'BRIDE',
      displayName: 'Janani S',
      email: 'janani@example.com',
      phoneNumber: '9840012345',
      accountStatus: 'ACTIVE',
      fcmTokens: [],
    });
    store.profiles.set('bride_1', {
      uid: 'bride_1',
      matrimonyId: 'TCS20260001',
      role: 'BRIDE',
      gender: 'FEMALE',
      status: 'APPROVED',
      paymentStatus: 'UNPAID', // Deliberately verify ₹50 event fee NEVER touches ₹100 profile paymentStatus!
      fullName: 'Janani Sundaram',
      currentCity: 'Madurai',
    });
    store.profilePrivate.set('bride_1', {
      uid: 'bride_1',
      mobileNumber: '9840012345',
      email: 'janani@example.com',
    });

    store.users.set('groom_2', {
      uid: 'groom_2',
      role: 'GROOM',
      displayName: 'Praveen R',
      accountStatus: 'ACTIVE',
      fcmTokens: [],
    });
    store.profiles.set('groom_2', {
      uid: 'groom_2',
      matrimonyId: 'TCS20260002',
      role: 'GROOM',
      gender: 'MALE',
      status: 'APPROVED',
      paymentStatus: 'PAID',
      fullName: 'Praveen Raj',
      currentCity: 'Coimbatore',
    });
  });

  it('keeps ₹50 event payments strictly isolated from ₹100 registration, enforces capacity, generates signed QR passes, and prevents duplicate check-in', async () => {
    const created = await createEventHandler('admin_1', {
      eventName: 'Chennai Manamalai Meet 2026',
      eventCategory: 'MANAMALAI',
      eventDescription: 'Annual Tamil Community Bride & Groom Introduction Gathering.',
      eventDate: '2099-11-15',
      startTime: '09:30',
      endTime: '16:30',
      venue: 'Kalaivanar Arangam',
      city: 'Chennai',
      address: 'Wallajah Road, Triplicane, Chennai',
      googleMapsUrl: '',
      associationName: 'Tamil Sangam Matrimony Committee',
      organizerName: 'S. Natarajan',
      organizerContact: '9840099999',
      registrationFeeInr: 50,
      accompanyingFamilyFeeInr: 25,
      allowAccompanyingFamily: true,
      maxFamilyMembers: 2,
      capacity: 5,
      registrationDeadline: '2099-11-10',
    });

    // Draft hidden from non-admin
    let publicEvents = await getUpcomingEventsHandler({}, false);
    expect(publicEvents.items).toHaveLength(0);

    await publishEventHandler('admin_1', { eventId: created.eventId, sendAnnouncement: true });
    publicEvents = await getUpcomingEventsHandler({}, false);
    expect(publicEvents.items).toHaveLength(1);

    // Register bride_1 (1 self + 0 accompanying = ₹50)
    const regRes = await createEventRegistrationHandler('bride_1', {
      eventId: created.eventId,
      accompanyingMembers: [],
    });
    expect(regRes.registration.totalAmountInr).toBe(50);
    expect(store.events.get(created.eventId)?.availableSeats).toBe(4);

    // Over-capacity reservation fails cleanly
    await expect(
      createEventRegistrationHandler('groom_2', {
        eventId: created.eventId,
        accompanyingMembers: [
          { name: 'Parent 1', relation: 'Father' },
          { name: 'Parent 2', relation: 'Mother' },
          { name: 'Uncle', relation: 'Uncle' },
          { name: 'Aunt', relation: 'Aunt' },
        ],
      })
    ).rejects.toThrow();

    // Event Razorpay order & verification
    const orderRes = await createEventPaymentOrderHandler(
      'bride_1',
      { registrationId: regRes.registration.registrationId },
      'rzp_test_key',
      mockGateway
    );
    expect(orderRes.amountInr).toBe(50);
    expect(store.payments.size).toBe(0); // ₹100 collection untouched

    const payId = 'pay_evt_1001';
    const sig = signPayment(orderRes.orderId, payId, keySecret);
    const verified = await verifyEventPaymentHandler(
      'bride_1',
      {
        registrationId: regRes.registration.registrationId,
        razorpayOrderId: orderRes.orderId,
        razorpayPaymentId: payId,
        razorpaySignature: sig,
      },
      keySecret,
      mockGateway
    );

    expect(verified.status).toBe('SUCCESS');
    expect(verified.eventRegistrationId).toMatch(/^EVT-\d{4}-\d{5}$/);
    // Critical: ₹100 matrimony profile registration paymentStatus stays UNPAID!
    expect(store.profiles.get('bride_1')?.paymentStatus).toBe('UNPAID');

    // Generate & verify QR pass + tamper rejection
    const pass = await generateEventPassHandler('bride_1', {
      registrationId: regRes.registration.registrationId,
    });
    await expect(
      verifyEventQRCodeHandler({ qrToken: `${pass.qrTokenReference}tampered` })
    ).rejects.toThrow(/signature/i);

    const qrValid = await verifyEventQRCodeHandler({ qrToken: pass.qrTokenReference });
    expect(qrValid.valid).toBe(true);
    expect(qrValid.alreadyCheckedIn).toBe(false);

    // Check-in succeeds once, blocks duplicate
    const checkIn = await checkInParticipantHandler('admin_1', { qrToken: pass.qrTokenReference });
    expect(checkIn.ok).toBe(true);
    await expect(
      checkInParticipantHandler('admin_1', { qrToken: pass.qrTokenReference })
    ).rejects.toThrow(/Duplicate check-in/i);

    // CSV Export & Revenue stats match
    const exported = await exportEventParticipantsHandler('admin_1', { eventId: created.eventId });
    expect(exported.rowCount).toBe(1);
    expect(exported.csvContent).toContain(verified.eventRegistrationId!);

    const revenue = await getEventRevenueReportHandler({ eventId: created.eventId });
    expect(revenue.summary.grossRevenueInr).toBe(50);
    expect(revenue.summary.netRevenueInr).toBe(50);
  });

  it('supports member cancellation seat restore, webhook idempotency, admin postpone/cancel/refund, and notification preferences', async () => {
    const ev = await createEventHandler('admin_1', {
      eventName: 'Madurai Bride & Groom Intro',
      eventCategory: 'INTRODUCTION_MEETING',
      eventDescription: 'Community introduction event in Madurai.',
      eventDate: '2099-12-01',
      startTime: '10:00',
      endTime: '15:00',
      venue: 'Tamukkam Hall',
      city: 'Madurai',
      address: 'Tamukkam Grounds, Madurai',
      googleMapsUrl: '',
      associationName: 'Madurai Tamil Association',
      organizerName: 'M. Kumar',
      organizerContact: '9840077777',
      registrationFeeInr: 50,
      accompanyingFamilyFeeInr: 0,
      allowAccompanyingFamily: true,
      maxFamilyMembers: 2,
      capacity: 10,
      registrationDeadline: '2099-11-25',
    });
    await publishEventHandler('admin_1', { eventId: ev.eventId, sendAnnouncement: false });

    const reg = await createEventRegistrationHandler('groom_2', {
      eventId: ev.eventId,
      accompanyingMembers: [{ name: 'Rajeshwari', relation: 'Mother' }],
    });
    expect(store.events.get(ev.eventId)?.availableSeats).toBe(8);

    // Webhook verifies COMMUNITY_EVENT_REGISTRATION idempotently
    const order = await createEventPaymentOrderHandler(
      'groom_2',
      { registrationId: reg.registration.registrationId },
      'rzp_test_key',
      mockGateway
    );
    const body = JSON.stringify({
      event: 'payment.captured',
      created_at: 1700000001,
      payload: {
        payment: {
          entity: {
            id: 'pay_wh_evt_1',
            order_id: order.orderId,
            amount: 5000,
            currency: 'INR',
            method: 'upi',
          },
        },
      },
    });
    const rawBody = Buffer.from(body, 'utf8');
    const whSig = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');

    const firstWh = await processRazorpayWebhookHandler({
      rawBody,
      signatureHeader: whSig,
      eventIdHeader: 'evt_wh_unique_1',
      webhookSecret,
    });
    expect(firstWh.status).toBe('CAPTURED');

    const dupWh = await processRazorpayWebhookHandler({
      rawBody,
      signatureHeader: whSig,
      eventIdHeader: 'evt_wh_unique_1',
      webhookSecret,
    });
    expect(dupWh.duplicateEvent).toBe(true);

    // Postpone updates date
    await postponeEventHandler('admin_1', {
      eventId: ev.eventId,
      newEventDate: '2099-12-10',
      newStartTime: '11:00',
      newEndTime: '16:00',
      reason: 'Hall maintenance schedule adjustment',
    });
    expect(store.events.get(ev.eventId)?.eventStatus).toBe('POSTPONED');

    // Member cancels paid registration -> restores 2 seats & marks REFUND_PENDING
    const cancelRes = await cancelEventRegistrationHandler('groom_2', {
      registrationId: reg.registration.registrationId,
      reason: 'Travel schedule change',
    });
    expect(cancelRes.registrationStatus).toBe('REFUND_PENDING');
    expect(store.events.get(ev.eventId)?.availableSeats).toBe(10);

    // Admin processes refund -> marks REFUNDED
    await processEventRefundHandler('admin_1', {
      paymentId: order.orderId,
      refundReference: 'rfnd_razorpay_9001',
      reason: 'Member cancelled prior to event',
    });
    expect(store.eventPayments.get(order.orderId)?.paymentStatus).toBe('REFUNDED');
    expect(store.eventRegistrations.get(reg.registration.registrationId)?.registrationStatus).toBe('REFUNDED');

    // Admin event cancellation works cleanly
    await cancelEventHandler('admin_1', { eventId: ev.eventId, reason: 'Moved online' });
    expect(store.events.get(ev.eventId)?.eventStatus).toBe('CANCELLED');

    // Notification preferences suppress opted-out categories
    await updateNotificationPreferencesHandler('bride_1', {
      eventAnnouncements: false,
    });
    const beforeSize = store.notifications.size;
    await dispatchUserNotification({
      uid: 'bride_1',
      type: 'EVENT_ANNOUNCEMENT',
      category: 'EVENT',
      titleEn: 'Suppressed Alert',
      titleTa: 'தவிர்க்கப்பட்டது',
      bodyEn: 'Should not create in-app notification.',
      bodyTa: 'வேண்டாம்',
    });
    expect(store.notifications.size).toBe(beforeSize);

    // Critical createServerNotification bypass still works
    await createServerNotification({
      uid: 'bride_1',
      type: 'SYSTEM',
      titleEn: 'Critical Notice',
      titleTa: 'முக்கிய தகவல்',
      bodyEn: 'System notice.',
      bodyTa: 'தகவல்',
    });
    expect(store.notifications.size).toBe(beforeSize + 1);
  });
});
