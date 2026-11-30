import crypto from 'crypto';
import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { adminDb, FieldValue } from '../config/firebase';
import { BILLING_DEFAULTS, COLLECTIONS, MATRIMONY_ID_CONFIG } from '../config/constants';
import { EVENT_QR_SIGNING_SECRET, getOptionalRuntimeSecret } from '../config/secrets';
import { dispatchUserNotification } from '../notifications/notificationService';
import { writeAuditLog } from '../utils/audit';
import type {
  CommunityEventDocument,
  EventCategory,
  EventCheckInDocument,
  EventPaymentDocument,
  EventRegistrationDocument,
  EventStatus,
  PaymentStatus,
  PublicProfileDocument,
  UserDocument,
} from '../types/domain';

export interface SignedQrPayload {
  v: 1;
  eid: string;
  rid: string;
  erid: string;
}

function getQrSigningSecret(): string {
  const configured = getOptionalRuntimeSecret(EVENT_QR_SIGNING_SECRET, 'EVENT_QR_SIGNING_SECRET');
  if (configured) return configured;
  if (process.env.NODE_ENV === 'test' || process.env.FUNCTIONS_EMULATOR === 'true' || process.env.VITEST === 'true') {
    return 'local-dev-event-qr-signing-secret';
  }
  throw new HttpsError(
    'failed-precondition',
    'Missing EVENT_QR_SIGNING_SECRET configuration for QR entry pass verification.'
  );
}

export function signEventQrPayload(payload: Omit<SignedQrPayload, 'v'>): string {
  const fullPayload: SignedQrPayload = { v: 1, ...payload };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getQrSigningSecret()).update(encoded).digest('base64url');
  return `EVTQR.${encoded}.${sig}`;
}

export function verifyEventQrToken(token: string): SignedQrPayload {
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'EVTQR') {
    throw new HttpsError('invalid-argument', 'Malformed event QR pass token.');
  }
  const [, encoded, providedSig] = parts;
  const expectedSig = crypto.createHmac('sha256', getQrSigningSecret()).update(encoded).digest('base64url');
  const a = Buffer.from(expectedSig, 'utf8');
  const b = Buffer.from(providedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new HttpsError('permission-denied', 'QR entry pass signature could not be verified.');
  }
  let parsed: SignedQrPayload;
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedQrPayload;
  } catch {
    throw new HttpsError('invalid-argument', 'Corrupted event QR payload.');
  }
  if (parsed.v !== 1 || !parsed.eid || !parsed.rid || !parsed.erid) {
    throw new HttpsError('invalid-argument', 'Incomplete event QR payload.');
  }
  return parsed;
}

export async function allocateEventRegistrationIdInTransaction(
  tx: FirebaseFirestore.Transaction
): Promise<string> {
  const counterRef = adminDb.collection(COLLECTIONS.COUNTERS).doc(MATRIMONY_ID_CONFIG.EVENT_REG_COUNTER_DOC);
  const counterSnap = await tx.get(counterRef);
  const currentYear = new Date().getFullYear();

  let seq = 1;
  if (counterSnap.exists) {
    const data = counterSnap.data() as { seq?: number; year?: number };
    if (data.year === currentYear && typeof data.seq === 'number') {
      seq = data.seq + 1;
    }
  }
  tx.set(
    counterRef,
    { seq, year: currentYear, updatedAt: FieldValue.serverTimestamp() },
    { merge: true }
  );
  return `${MATRIMONY_ID_CONFIG.EVENT_REG_PREFIX}-${currentYear}-${String(seq).padStart(5, '0')}`;
}

export async function allocateEventReceiptNumberInTransaction(
  tx: FirebaseFirestore.Transaction
): Promise<string> {
  const counterRef = adminDb.collection(COLLECTIONS.COUNTERS).doc('eventReceiptSeq');
  const counterSnap = await tx.get(counterRef);
  const year = new Date().getFullYear();
  let seq = 1;
  if (counterSnap.exists) {
    const data = counterSnap.data() as { seq?: number; year?: number };
    if (data.year === year && typeof data.seq === 'number') {
      seq = data.seq + 1;
    }
  }
  tx.set(counterRef, { seq, year, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  return `EVT-REC-${year}-${String(seq).padStart(6, '0')}`;
}

const eventCategoryEnum = z.enum([
  'MANAMALAI',
  'INTRODUCTION_MEETING',
  'COMMUNITY_GATHERING',
  'MARRIAGE_MEET',
  'FAMILY_INTERACTION',
  'CULTURAL_EVENT',
  'ASSOCIATION_EVENT',
]);

export const listEventsSchema = z.object({
  category: eventCategoryEnum.or(z.literal('ALL')).default('ALL'),
  city: z.string().trim().max(80).optional(),
  includeAllStatuses: z.boolean().default(false),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const eventIdSchema = z.object({
  eventId: z.string().trim().min(3).max(128),
});

export const accompanyingMemberSchema = z.object({
  name: z.string().trim().min(2).max(80),
  relation: z.string().trim().min(2).max(60),
});

export const createEventRegistrationSchema = z.object({
  eventId: z.string().trim().min(3).max(128),
  accompanyingMembers: z.array(accompanyingMemberSchema).max(6).default([]),
});

export const registrationIdSchema = z.object({
  registrationId: z.string().trim().min(3).max(128),
  reason: z.string().trim().max(300).optional(),
});

export const createEventSchema = z.object({
  eventName: z.string().trim().min(3).max(160),
  eventNameTa: z.string().trim().max(160).nullable().optional(),
  eventCategory: eventCategoryEnum,
  shortDescription: z.string().trim().max(240).nullable().optional(),
  eventDescription: z.string().trim().min(10).max(4000),
  eventDescriptionTa: z.string().trim().max(4000).nullable().optional(),
  eventPosterPath: z.string().trim().max(400).nullable().optional(),
  eventPosterUrl: z.string().trim().max(1000).nullable().optional(),
  eventDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format for eventDate'),
  startTime: z.string().trim().min(3).max(20),
  endTime: z.string().trim().min(3).max(20),
  venue: z.string().trim().min(2).max(200),
  city: z.string().trim().min(2).max(100),
  address: z.string().trim().min(5).max(300),
  googleMapsUrl: z.string().trim().max(500).default(''),
  associationName: z.string().trim().min(2).max(160),
  organizerName: z.string().trim().min(2).max(120),
  organizerContact: z.string().trim().min(6).max(60),
  registrationFeeInr: z.coerce.number().min(0).max(10000).default(BILLING_DEFAULTS.EVENT_DEFAULT_FEE_INR),
  accompanyingFamilyFeeInr: z.coerce.number().min(0).max(10000).default(0),
  allowAccompanyingFamily: z.boolean().default(true),
  maxFamilyMembers: z.coerce.number().int().min(0).max(6).default(2),
  capacity: z.coerce.number().int().min(5).max(5000),
  registrationDeadline: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  registrationTerms: z.string().trim().max(2000).default('Carry Matrimony ID and digital QR entry pass.'),
  cancellationPolicy: z.string().trim().max(1000).default('Cancellations allowed before registration deadline.'),
  refundPolicy: z.string().trim().max(1000).default('Eligible refunds processed by admin to original payment source.'),
});

export const updateEventSchema = z.object({
  eventId: z.string().trim().min(3).max(128),
  updates: createEventSchema.partial(),
});

export const publishEventSchema = z.object({
  eventId: z.string().trim().min(3).max(128),
  sendAnnouncement: z.boolean().default(true),
});

export const cancelEventSchema = z.object({
  eventId: z.string().trim().min(3).max(128),
  reason: z.string().trim().min(5).max(300),
});

export const postponeEventSchema = z.object({
  eventId: z.string().trim().min(3).max(128),
  newEventDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  newStartTime: z.string().trim().min(3).max(20),
  newEndTime: z.string().trim().min(3).max(20),
  newRegistrationDeadline: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  reason: z.string().trim().min(5).max(300),
});

export const sendAnnouncementSchema = z.object({
  eventId: z.string().trim().min(3).max(128),
  customTitleEn: z.string().trim().max(160).optional(),
  customBodyEn: z.string().trim().max(500).optional(),
  customTitleTa: z.string().trim().max(160).optional(),
  customBodyTa: z.string().trim().max(500).optional(),
});

export const participantsQuerySchema = z.object({
  eventId: z.string().trim().min(3).max(128),
  status: z
    .enum(['ALL', 'PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'REFUND_PENDING', 'REFUNDED', 'CHECKED_IN'])
    .default('ALL'),
});

export const verifyQrSchema = z.object({
  qrToken: z.string().trim().max(1000).optional(),
  eventRegistrationId: z.string().trim().max(64).optional(),
  eventId: z.string().trim().max(128).optional(),
});

export const refundEventPaymentSchema = z.object({
  paymentId: z.string().trim().min(4).max(128),
  refundReference: z.string().trim().min(3).max(120),
  reason: z.string().trim().min(5).max(300),
});

async function assertApprovedMember(uid: string): Promise<{ user: UserDocument; profile: PublicProfileDocument }> {
  const [userSnap, profileSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.USERS).doc(uid).get(),
    adminDb.collection(COLLECTIONS.PROFILES).doc(uid).get(),
  ]);
  if (!userSnap.exists) {
    throw new HttpsError('failed-precondition', 'Member account not initialized.');
  }
  const user = userSnap.data() as UserDocument;
  if (user.accountStatus !== 'ACTIVE' || (user.role !== 'BRIDE' && user.role !== 'GROOM')) {
    throw new HttpsError('permission-denied', 'Active Bride or Groom membership is required.');
  }
  if (!profileSnap.exists) {
    throw new HttpsError('failed-precondition', 'Complete your matrimony profile before registering for events.');
  }
  const profile = profileSnap.data() as PublicProfileDocument;
  if (profile.status !== 'APPROVED') {
    throw new HttpsError('failed-precondition', 'Your matrimony profile must be approved before registering for community events.');
  }
  return { user, profile };
}

export async function getUpcomingEventsHandler(rawInput: unknown, isAdminCaller = false) {
  const parsed = listEventsSchema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid event filter parameters.');
  }
  const { category, city, includeAllStatuses, limit } = parsed.data;

  const snap = await adminDb.collection(COLLECTIONS.EVENTS).orderBy('eventDate', 'asc').limit(limit).get();
  const cityNeedle = city?.trim().toLowerCase() ?? '';

  const items = snap.docs
    .map((d) => d.data() as CommunityEventDocument)
    .filter((ev) => {
      if (!isAdminCaller && ev.eventStatus === 'DRAFT') return false;
      if (!includeAllStatuses && !isAdminCaller && ev.eventStatus !== 'PUBLISHED' && ev.eventStatus !== 'POSTPONED') {
        return false;
      }
      if (category !== 'ALL' && ev.eventCategory !== (category as EventCategory)) return false;
      if (cityNeedle && !ev.city.toLowerCase().includes(cityNeedle)) return false;
      return true;
    });

  return { items };
}

export async function getEventDetailsHandler(callerUid: string | null, isAdminCaller: boolean, rawInput: unknown) {
  const parsed = eventIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid eventId is required.');
  }
  const eventSnap = await adminDb.collection(COLLECTIONS.EVENTS).doc(parsed.data.eventId).get();
  if (!eventSnap.exists) {
    throw new HttpsError('not-found', 'Community event not found.');
  }
  const event = eventSnap.data() as CommunityEventDocument;
  if (event.eventStatus === 'DRAFT' && !isAdminCaller) {
    throw new HttpsError('permission-denied', 'This event has not been published yet.');
  }

  let myRegistration: EventRegistrationDocument | null = null;
  if (callerUid) {
    const regSnap = await adminDb
      .collection(COLLECTIONS.EVENT_REGISTRATIONS)
      .where('eventId', '==', event.eventId)
      .where('userUid', '==', callerUid)
      .limit(5)
      .get();
    myRegistration =
      regSnap.docs
        .map((d) => d.data() as EventRegistrationDocument)
        .find((r) => r.registrationStatus !== 'CANCELLED' && r.registrationStatus !== 'REFUNDED') ?? null;
  }

  return { event, myRegistration };
}

export async function createEventRegistrationHandler(callerUid: string, rawInput: unknown) {
  const parsed = createEventRegistrationSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid registration payload.');
  }
  const { eventId, accompanyingMembers } = parsed.data;
  const { user, profile } = await assertApprovedMember(callerUid);

  const eventRef = adminDb.collection(COLLECTIONS.EVENTS).doc(eventId);
  const regRef = adminDb.collection(COLLECTIONS.EVENT_REGISTRATIONS).doc();
  const todayStr = new Date().toISOString().slice(0, 10);

  let createdReg: EventRegistrationDocument | null = null;

  await adminDb.runTransaction(async (tx) => {
    const [eventSnap, existingSnap] = await Promise.all([
      tx.get(eventRef),
      tx.get(
        adminDb
          .collection(COLLECTIONS.EVENT_REGISTRATIONS)
          .where('eventId', '==', eventId)
          .where('userUid', '==', callerUid)
          .limit(5)
      ),
    ]);

    if (!eventSnap.exists) {
      throw new HttpsError('not-found', 'Community event not found.');
    }
    const event = eventSnap.data() as CommunityEventDocument;

    if (event.eventStatus !== 'PUBLISHED' && event.eventStatus !== 'POSTPONED') {
      throw new HttpsError('failed-precondition', `Registrations are closed (status: ${event.eventStatus}).`);
    }
    if (event.registrationDeadline && todayStr > event.registrationDeadline) {
      throw new HttpsError('failed-precondition', 'Registration deadline has passed for this event.');
    }

    const activeExisting = existingSnap.docs
      .map((d) => d.data() as EventRegistrationDocument)
      .find((r) => r.registrationStatus === 'PENDING_PAYMENT' || r.registrationStatus === 'CONFIRMED' || r.registrationStatus === 'CHECKED_IN');

    if (activeExisting) {
      if (activeExisting.registrationStatus === 'PENDING_PAYMENT') {
        createdReg = activeExisting;
        return;
      }
      throw new HttpsError('already-exists', 'You already have a confirmed registration for this event.');
    }

    if (!event.allowAccompanyingFamily && accompanyingMembers.length > 0) {
      throw new HttpsError('invalid-argument', 'Accompanying family members are not allowed for this event.');
    }
    if (accompanyingMembers.length > event.maxFamilyMembers) {
      throw new HttpsError(
        'invalid-argument',
        `At most ${event.maxFamilyMembers} accompanying family members can be included.`
      );
    }

    const seatsReserved = 1 + accompanyingMembers.length;
    if (event.availableSeats < seatsReserved) {
      throw new HttpsError(
        'resource-exhausted',
        `Only ${event.availableSeats} seat(s) remaining for this event.`
      );
    }

    // Strictly isolated event fee (defaults to ₹50 INR; never reads ₹100 profile registration fee)
    const baseFeeInr =
      typeof event.registrationFeeInr === 'number' && event.registrationFeeInr >= 0
        ? event.registrationFeeInr
        : BILLING_DEFAULTS.EVENT_DEFAULT_FEE_INR;
    const familyFeeInr =
      accompanyingMembers.length *
      (typeof event.accompanyingFamilyFeeInr === 'number' && event.accompanyingFamilyFeeInr >= 0
        ? event.accompanyingFamilyFeeInr
        : 0);
    const totalAmountInr = baseFeeInr + familyFeeInr;
    const isFree = totalAmountInr === 0;

    let evtRegId: string | null = null;
    let qrTokenReference: string | null = null;
    if (isFree) {
      evtRegId = await allocateEventRegistrationIdInTransaction(tx);
      qrTokenReference = signEventQrPayload({
        eid: event.eventId,
        rid: regRef.id,
        erid: evtRegId,
      });
    }

    const docData: EventRegistrationDocument = {
      registrationId: regRef.id,
      eventRegistrationId: evtRegId,
      eventId: event.eventId,
      eventName: event.eventName,
      eventDate: event.eventDate,
      startTime: event.startTime,
      eventVenue: event.venue,
      eventCity: event.city,
      userUid: callerUid,
      matrimonyId: profile.matrimonyId,
      participantType: profile.role,
      participantDetails: {
        fullName: profile.fullName,
        matrimonyId: profile.matrimonyId,
        gender: profile.gender,
        city: profile.currentCity,
      },
      accompanyingMembers,
      seatsReserved,
      baseFeeInr,
      familyFeeInr,
      totalAmountInr,
      paymentPurpose: 'COMMUNITY_EVENT_REGISTRATION',
      paymentStatus: isFree ? 'SUCCESS' : 'CREATED',
      paymentId: null,
      qrTokenReference,
      registrationStatus: isFree ? 'CONFIRMED' : 'PENDING_PAYMENT',
      registeredAt: FieldValue.serverTimestamp() as unknown as string,
      cancelledAt: null,
      checkedInAt: null,
      checkedInBy: null,
      updatedAt: FieldValue.serverTimestamp() as unknown as string,
    };

    tx.update(eventRef, {
      availableSeats: event.availableSeats - seatsReserved,
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.set(regRef, docData);

    createdReg = {
      ...docData,
      registeredAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: user.role,
    action: 'EVENT_REGISTRATION_CREATED',
    targetCollection: COLLECTIONS.EVENT_REGISTRATIONS,
    targetId: (createdReg as EventRegistrationDocument | null)?.registrationId ?? regRef.id,
    metadata: { eventId, accompanyingCount: accompanyingMembers.length },
  });

  return { ok: true, registration: createdReg };
}

export async function getMyEventRegistrationsHandler(callerUid: string) {
  const snap = await adminDb
    .collection(COLLECTIONS.EVENT_REGISTRATIONS)
    .where('userUid', '==', callerUid)
    .orderBy('registeredAt', 'desc')
    .limit(50)
    .get();

  return {
    items: snap.docs.map((d) => d.data() as EventRegistrationDocument),
  };
}

export async function cancelEventRegistrationHandler(callerUid: string, rawInput: unknown) {
  const parsed = registrationIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid registrationId is required.');
  }
  const { registrationId, reason } = parsed.data;

  const regRef = adminDb.collection(COLLECTIONS.EVENT_REGISTRATIONS).doc(registrationId);

  let nextStatus: 'CANCELLED' | 'REFUND_PENDING' = 'CANCELLED';

  await adminDb.runTransaction(async (tx) => {
    const regSnap = await tx.get(regRef);
    if (!regSnap.exists) {
      throw new HttpsError('not-found', 'Event registration not found.');
    }
    const reg = regSnap.data() as EventRegistrationDocument;
    if (reg.userUid !== callerUid) {
      throw new HttpsError('permission-denied', 'You can only cancel your own event registration.');
    }
    if (reg.registrationStatus === 'CHECKED_IN') {
      throw new HttpsError('failed-precondition', 'Checked-in registrations cannot be cancelled.');
    }
    if (reg.registrationStatus === 'CANCELLED' || reg.registrationStatus === 'REFUNDED') {
      throw new HttpsError('failed-precondition', 'Registration is already cancelled.');
    }

    const eventRef = adminDb.collection(COLLECTIONS.EVENTS).doc(reg.eventId);
    const eventSnap = await tx.get(eventRef);
    const wasPaid = reg.paymentStatus === 'SUCCESS' && reg.totalAmountInr > 0;
    nextStatus = wasPaid ? 'REFUND_PENDING' : 'CANCELLED';

    if (eventSnap.exists) {
      const event = eventSnap.data() as CommunityEventDocument;
      tx.update(eventRef, {
        availableSeats: Math.min(event.capacity, event.availableSeats + reg.seatsReserved),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    tx.update(regRef, {
      registrationStatus: nextStatus,
      cancelledAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (wasPaid && reg.paymentId) {
      tx.update(adminDb.collection(COLLECTIONS.EVENT_PAYMENTS).doc(reg.paymentId), {
        refundStatus: 'PENDING',
        refundReason: reason ?? 'Cancelled by member',
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  });

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: 'BRIDE',
    action: 'EVENT_REGISTRATION_CANCELLED',
    targetCollection: COLLECTIONS.EVENT_REGISTRATIONS,
    targetId: registrationId,
    metadata: { nextStatus, reason: reason ?? null },
  });

  return { ok: true, registrationId, registrationStatus: nextStatus };
}

export async function generateEventPassHandler(callerUid: string, rawInput: unknown) {
  const parsed = registrationIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid registrationId is required.');
  }
  const snap = await adminDb.collection(COLLECTIONS.EVENT_REGISTRATIONS).doc(parsed.data.registrationId).get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Event registration not found.');
  }
  const reg = snap.data() as EventRegistrationDocument;
  if (reg.userUid !== callerUid) {
    throw new HttpsError('permission-denied', 'Unauthorized pass access.');
  }
  if (reg.registrationStatus !== 'CONFIRMED' && reg.registrationStatus !== 'CHECKED_IN') {
    throw new HttpsError('failed-precondition', 'Entry pass is available only after payment confirmation.');
  }
  if (!reg.eventRegistrationId || !reg.qrTokenReference) {
    throw new HttpsError('failed-precondition', 'QR entry pass is not yet issued for this registration.');
  }

  return {
    registration: reg,
    qrTokenReference: reg.qrTokenReference,
    eventRegistrationId: reg.eventRegistrationId,
  };
}

export async function createEventHandler(adminUid: string, rawInput: unknown) {
  const parsed = createEventSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid event details.');
  }
  const data = parsed.data;
  const ref = adminDb.collection(COLLECTIONS.EVENTS).doc();

  const payload: CommunityEventDocument = {
    eventId: ref.id,
    eventName: data.eventName,
    eventNameTa: data.eventNameTa ?? null,
    eventCategory: data.eventCategory,
    shortDescription: data.shortDescription ?? null,
    eventDescription: data.eventDescription,
    eventDescriptionTa: data.eventDescriptionTa ?? null,
    eventPosterPath: data.eventPosterPath ?? null,
    eventPosterUrl: data.eventPosterUrl ?? null,
    eventDate: data.eventDate,
    startTime: data.startTime,
    endTime: data.endTime,
    venue: data.venue,
    city: data.city,
    address: data.address,
    googleMapsUrl: data.googleMapsUrl,
    associationName: data.associationName,
    organizerName: data.organizerName,
    organizerContact: data.organizerContact,
    registrationFeeInr: data.registrationFeeInr,
    accompanyingFamilyFeeInr: data.accompanyingFamilyFeeInr,
    allowAccompanyingFamily: data.allowAccompanyingFamily,
    maxFamilyMembers: data.maxFamilyMembers,
    capacity: data.capacity,
    availableSeats: data.capacity,
    registrationDeadline: data.registrationDeadline,
    registrationTerms: data.registrationTerms,
    cancellationPolicy: data.cancellationPolicy,
    refundPolicy: data.refundPolicy,
    eventStatus: 'DRAFT',
    publishedAt: null,
    createdBy: adminUid,
    createdAt: FieldValue.serverTimestamp() as unknown as string,
    updatedAt: FieldValue.serverTimestamp() as unknown as string,
  };

  await ref.set(payload);

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'EVENT_CREATED',
    targetCollection: COLLECTIONS.EVENTS,
    targetId: ref.id,
    metadata: { eventName: data.eventName, registrationFeeInr: data.registrationFeeInr },
  });

  return { ok: true, eventId: ref.id };
}

export async function updateEventHandler(adminUid: string, rawInput: unknown) {
  const parsed = updateEventSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid event update payload.');
  }
  const { eventId, updates } = parsed.data;
  const ref = adminDb.collection(COLLECTIONS.EVENTS).doc(eventId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Event not found.');
  }
  const current = snap.data() as CommunityEventDocument;

  let nextAvailableSeats = current.availableSeats;
  if (typeof updates.capacity === 'number') {
    const bookedSeats = Math.max(0, current.capacity - current.availableSeats);
    if (updates.capacity < bookedSeats) {
      throw new HttpsError(
        'failed-precondition',
        `Cannot reduce capacity below already reserved seats (${bookedSeats}).`
      );
    }
    nextAvailableSeats = updates.capacity - bookedSeats;
  }

  await ref.update({
    ...updates,
    availableSeats: nextAvailableSeats,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'EVENT_UPDATED',
    targetCollection: COLLECTIONS.EVENTS,
    targetId: eventId,
    metadata: { updatedKeys: Object.keys(updates) },
  });

  return { ok: true, eventId };
}

async function broadcastEventNotificationToMembers(params: {
  event: CommunityEventDocument;
  type: 'EVENT_ANNOUNCEMENT' | 'EVENT_CANCELLED' | 'EVENT_POSTPONED' | 'EVENT_UPDATED';
  titleEn: string;
  titleTa: string;
  bodyEn: string;
  bodyTa: string;
  targetConfirmedOnly?: boolean;
}): Promise<number> {
  let targetUids: string[] = [];

  if (params.targetConfirmedOnly) {
    const regsSnap = await adminDb
      .collection(COLLECTIONS.EVENT_REGISTRATIONS)
      .where('eventId', '==', params.event.eventId)
      .limit(500)
      .get();
    targetUids = Array.from(
      new Set(
        regsSnap.docs
          .map((d) => d.data() as EventRegistrationDocument)
          .filter((r) => r.registrationStatus === 'CONFIRMED' || r.registrationStatus === 'CHECKED_IN')
          .map((r) => r.userUid)
      )
    );
  } else {
    const usersSnap = await adminDb
      .collection(COLLECTIONS.USERS)
      .where('accountStatus', '==', 'ACTIVE')
      .limit(500)
      .get();
    targetUids = usersSnap.docs
      .map((d) => d.data() as UserDocument)
      .filter((u) => u.role === 'BRIDE' || u.role === 'GROOM')
      .map((u) => u.uid);
  }

  let notified = 0;
  for (const uid of targetUids) {
    await dispatchUserNotification({
      uid,
      type: params.type,
      category: 'EVENT',
      titleEn: params.titleEn,
      titleTa: params.titleTa,
      bodyEn: params.bodyEn,
      bodyTa: params.bodyTa,
      link: `/member/events/${params.event.eventId}`,
    });
    notified += 1;
  }
  return notified;
}

export async function publishEventHandler(adminUid: string, rawInput: unknown) {
  const parsed = publishEventSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid eventId is required.');
  }
  const { eventId, sendAnnouncement } = parsed.data;
  const ref = adminDb.collection(COLLECTIONS.EVENTS).doc(eventId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Event not found.');
  }
  const event = snap.data() as CommunityEventDocument;

  await ref.update({
    eventStatus: 'PUBLISHED' as EventStatus,
    publishedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  let notifiedCount = 0;
  if (sendAnnouncement) {
    notifiedCount = await broadcastEventNotificationToMembers({
      event,
      type: 'EVENT_ANNOUNCEMENT',
      titleEn: `New Community Event: ${event.eventName}`,
      titleTa: `புதிய சமுதாய நிகழ்வு: ${event.eventNameTa || event.eventName}`,
      bodyEn: `${event.eventDate} • ${event.city} — Register for ₹${event.registrationFeeInr}`,
      bodyTa: `${event.eventDate} • ${event.city} — பதிவு கட்டணம் ₹${event.registrationFeeInr}`,
    });
  }

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'EVENT_PUBLISHED',
    targetCollection: COLLECTIONS.EVENTS,
    targetId: eventId,
    metadata: { sendAnnouncement, notifiedCount },
  });

  return { ok: true, eventId, notifiedCount };
}

export async function sendEventAnnouncementHandler(adminUid: string, rawInput: unknown) {
  const parsed = sendAnnouncementSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid eventId is required.');
  }
  const { eventId, customTitleEn, customBodyEn, customTitleTa, customBodyTa } = parsed.data;
  const snap = await adminDb.collection(COLLECTIONS.EVENTS).doc(eventId).get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Event not found.');
  }
  const event = snap.data() as CommunityEventDocument;

  const notifiedCount = await broadcastEventNotificationToMembers({
    event,
    type: 'EVENT_ANNOUNCEMENT',
    titleEn: customTitleEn || `Community Event Announcement: ${event.eventName}`,
    titleTa: customTitleTa || `நிகழ்வு அறிவிப்பு: ${event.eventNameTa || event.eventName}`,
    bodyEn: customBodyEn || `Join us on ${event.eventDate} (${event.startTime}) at ${event.venue}, ${event.city}.`,
    bodyTa: customBodyTa || `${event.eventDate} (${event.startTime}) அன்று ${event.venue}, ${event.city} இடத்தில் கலந்துகொள்ளுங்கள்.`,
  });

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'EVENT_ANNOUNCEMENT_SENT',
    targetCollection: COLLECTIONS.EVENTS,
    targetId: eventId,
    metadata: { notifiedCount },
  });

  return { ok: true, eventId, notifiedCount };
}

export async function cancelEventHandler(adminUid: string, rawInput: unknown) {
  const parsed = cancelEventSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Cancellation reason is required.');
  }
  const { eventId, reason } = parsed.data;
  const ref = adminDb.collection(COLLECTIONS.EVENTS).doc(eventId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Event not found.');
  }
  const event = snap.data() as CommunityEventDocument;

  await ref.update({
    eventStatus: 'CANCELLED' as EventStatus,
    updatedAt: FieldValue.serverTimestamp(),
  });

  const regsSnap = await adminDb.collection(COLLECTIONS.EVENT_REGISTRATIONS).where('eventId', '==', eventId).limit(500).get();
  for (const d of regsSnap.docs) {
    const reg = d.data() as EventRegistrationDocument;
    if (reg.registrationStatus === 'CONFIRMED' && reg.paymentStatus === 'SUCCESS' && reg.totalAmountInr > 0) {
      await d.ref.update({
        registrationStatus: 'REFUND_PENDING',
        cancelledAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      if (reg.paymentId) {
        await adminDb.collection(COLLECTIONS.EVENT_PAYMENTS).doc(reg.paymentId).update({
          refundStatus: 'PENDING',
          refundReason: reason,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    } else if (reg.registrationStatus === 'PENDING_PAYMENT') {
      await d.ref.update({
        registrationStatus: 'CANCELLED',
        cancelledAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  }

  const notifiedCount = await broadcastEventNotificationToMembers({
    event,
    type: 'EVENT_CANCELLED',
    titleEn: `Event Cancelled: ${event.eventName}`,
    titleTa: `நிகழ்வு ரத்து செய்யப்பட்டது: ${event.eventNameTa || event.eventName}`,
    bodyEn: `This event has been cancelled (${reason}). Paid registrations are queued for refund.`,
    bodyTa: `இந்த நிகழ்வு ரத்து செய்யப்பட்டுள்ளது (${reason}). கட்டணங்கள் திருப்பிச் செலுத்தப்படும்.`,
    targetConfirmedOnly: true,
  });

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'EVENT_CANCELLED',
    targetCollection: COLLECTIONS.EVENTS,
    targetId: eventId,
    metadata: { reason, notifiedCount },
  });

  return { ok: true, eventId, notifiedCount };
}

export async function postponeEventHandler(adminUid: string, rawInput: unknown) {
  const parsed = postponeEventSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid postpone parameters.');
  }
  const { eventId, newEventDate, newStartTime, newEndTime, newRegistrationDeadline, reason } = parsed.data;
  const ref = adminDb.collection(COLLECTIONS.EVENTS).doc(eventId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Event not found.');
  }
  const event = snap.data() as CommunityEventDocument;

  await ref.update({
    eventStatus: 'POSTPONED' as EventStatus,
    eventDate: newEventDate,
    startTime: newStartTime,
    endTime: newEndTime,
    registrationDeadline: newRegistrationDeadline ?? newEventDate,
    updatedAt: FieldValue.serverTimestamp(),
  });

  const regsSnap = await adminDb.collection(COLLECTIONS.EVENT_REGISTRATIONS).where('eventId', '==', eventId).limit(500).get();
  for (const d of regsSnap.docs) {
    await d.ref.update({
      eventDate: newEventDate,
      startTime: newStartTime,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  const notifiedCount = await broadcastEventNotificationToMembers({
    event: { ...event, eventDate: newEventDate, startTime: newStartTime },
    type: 'EVENT_POSTPONED',
    titleEn: `Event Rescheduled: ${event.eventName}`,
    titleTa: `நிகழ்வு தேதி மாற்றம்: ${event.eventNameTa || event.eventName}`,
    bodyEn: `Moved to ${newEventDate} (${newStartTime} - ${newEndTime}). Reason: ${reason}. Your QR pass remains valid.`,
    bodyTa: `புதிய தேதி: ${newEventDate} (${newStartTime} - ${newEndTime}). காரணம்: ${reason}. உங்கள் QR நுழைவுச்சீட்டு செல்லுபடியாகும்.`,
    targetConfirmedOnly: true,
  });

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'EVENT_POSTPONED',
    targetCollection: COLLECTIONS.EVENTS,
    targetId: eventId,
    metadata: { newEventDate, newStartTime, newEndTime, reason, notifiedCount },
  });

  return { ok: true, eventId, notifiedCount };
}

export async function getEventParticipantsHandler(rawInput: unknown) {
  const parsed = participantsQuerySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid eventId is required.');
  }
  const { eventId, status } = parsed.data;
  const snap = await adminDb
    .collection(COLLECTIONS.EVENT_REGISTRATIONS)
    .where('eventId', '==', eventId)
    .orderBy('registeredAt', 'desc')
    .limit(500)
    .get();

  const items = snap.docs
    .map((d) => d.data() as EventRegistrationDocument)
    .filter((r) => status === 'ALL' || r.registrationStatus === status);

  return { items, totalCount: items.length };
}

export async function exportEventParticipantsHandler(adminUid: string, rawInput: unknown) {
  const { items } = await getEventParticipantsHandler(rawInput);
  const escapeCsv = (val: unknown) => {
    const str = String(val ?? '');
    return `"${str.replace(/"/g, '""')}"`;
  };
  const header = [
    'Event Registration ID',
    'Matrimony ID',
    'Participant Name',
    'Role',
    'City',
    'Accompanying Count',
    'Seats Reserved',
    'Total Amount INR',
    'Payment Status',
    'Registration Status',
    'Checked In At',
  ].join(',');

  const rows = items.map((r) =>
    [
      escapeCsv(r.eventRegistrationId ?? r.registrationId),
      escapeCsv(r.matrimonyId ?? ''),
      escapeCsv(r.participantDetails.fullName),
      escapeCsv(r.participantType),
      escapeCsv(r.participantDetails.city),
      r.accompanyingMembers.length,
      r.seatsReserved,
      r.totalAmountInr,
      escapeCsv(r.paymentStatus),
      escapeCsv(r.registrationStatus),
      escapeCsv(r.checkedInAt ?? ''),
    ].join(',')
  );

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'EVENT_PARTICIPANTS_EXPORTED',
    targetCollection: COLLECTIONS.EVENT_REGISTRATIONS,
    targetId: (rawInput as { eventId?: string })?.eventId ?? 'UNKNOWN',
    metadata: { rowCount: items.length },
  });

  return {
    csvContent: [header, ...rows].join('\n'),
    rowCount: items.length,
  };
}

export async function getEventRevenueReportHandler(rawInput?: unknown) {
  const eventId = (rawInput as { eventId?: string } | undefined)?.eventId;
  const paymentsSnap = eventId
    ? await adminDb.collection(COLLECTIONS.EVENT_PAYMENTS).where('eventId', '==', eventId).limit(500).get()
    : await adminDb.collection(COLLECTIONS.EVENT_PAYMENTS).orderBy('createdAt', 'desc').limit(500).get();

  const payments = paymentsSnap.docs.map((d) => d.data() as EventPaymentDocument);
  let grossRevenueInr = 0;
  let refundedAmountInr = 0;
  let successCount = 0;
  let pendingRefundCount = 0;

  for (const p of payments) {
    if (p.paymentStatus === 'SUCCESS') {
      grossRevenueInr += p.amountInr;
      successCount += 1;
    } else if (p.paymentStatus === 'REFUNDED') {
      refundedAmountInr += p.refundAmount ?? p.amountInr;
    }
    if (p.refundStatus === 'PENDING') {
      pendingRefundCount += 1;
    }
  }

  return {
    summary: {
      grossRevenueInr,
      refundedAmountInr,
      netRevenueInr: Math.max(0, grossRevenueInr - refundedAmountInr),
      successCount,
      pendingRefundCount,
    },
    payments,
  };
}

export async function verifyEventQRCodeHandler(rawInput: unknown) {
  const parsed = verifyQrSchema.safeParse(rawInput);
  if (!parsed.success || (!parsed.data.qrToken && !parsed.data.eventRegistrationId)) {
    throw new HttpsError('invalid-argument', 'Provide qrToken or eventRegistrationId.');
  }

  let reg: EventRegistrationDocument | null = null;
  if (parsed.data.qrToken) {
    const payload = verifyEventQrToken(parsed.data.qrToken);
    if (parsed.data.eventId && payload.eid !== parsed.data.eventId) {
      throw new HttpsError('failed-precondition', 'QR pass belongs to a different event.');
    }
    const snap = await adminDb.collection(COLLECTIONS.EVENT_REGISTRATIONS).doc(payload.rid).get();
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Registration referenced by QR pass does not exist.');
    }
    reg = snap.data() as EventRegistrationDocument;
    if (reg.eventRegistrationId !== payload.erid) {
      throw new HttpsError('permission-denied', 'QR registration identifier mismatch.');
    }
  } else if (parsed.data.eventRegistrationId) {
    const snap = await adminDb
      .collection(COLLECTIONS.EVENT_REGISTRATIONS)
      .where('eventRegistrationId', '==', parsed.data.eventRegistrationId.toUpperCase())
      .limit(1)
      .get();
    if (snap.empty) {
      throw new HttpsError('not-found', 'No registration matched that Event Registration ID.');
    }
    reg = snap.docs[0].data() as EventRegistrationDocument;
    if (parsed.data.eventId && reg.eventId !== parsed.data.eventId) {
      throw new HttpsError('failed-precondition', 'Registration belongs to a different event.');
    }
  }

  if (!reg) {
    throw new HttpsError('not-found', 'Registration not found.');
  }

  const eligible = reg.registrationStatus === 'CONFIRMED' && reg.paymentStatus === 'SUCCESS';
  return {
    valid: eligible,
    alreadyCheckedIn: reg.registrationStatus === 'CHECKED_IN',
    registration: {
      registrationId: reg.registrationId,
      eventRegistrationId: reg.eventRegistrationId,
      eventId: reg.eventId,
      eventName: reg.eventName,
      eventDate: reg.eventDate,
      matrimonyId: reg.matrimonyId,
      participantType: reg.participantType,
      participantDetails: reg.participantDetails,
      accompanyingMembers: reg.accompanyingMembers,
      seatsReserved: reg.seatsReserved,
      registrationStatus: reg.registrationStatus,
      paymentStatus: reg.paymentStatus,
      checkedInAt: reg.checkedInAt,
    },
  };
}

export async function checkInParticipantHandler(adminUid: string, rawInput: unknown) {
  const parsed = verifyQrSchema.safeParse(rawInput);
  if (!parsed.success || (!parsed.data.qrToken && !parsed.data.eventRegistrationId)) {
    throw new HttpsError('invalid-argument', 'Provide qrToken or eventRegistrationId for check-in.');
  }

  let registrationId = '';
  let expectedEventId = parsed.data.eventId;

  if (parsed.data.qrToken) {
    const tokenPayload = verifyEventQrToken(parsed.data.qrToken);
    if (expectedEventId && tokenPayload.eid !== expectedEventId) {
      throw new HttpsError('failed-precondition', 'QR pass belongs to a different event.');
    }
    registrationId = tokenPayload.rid;
    expectedEventId = expectedEventId ?? tokenPayload.eid;
  } else if (parsed.data.eventRegistrationId) {
    const lookupSnap = await adminDb
      .collection(COLLECTIONS.EVENT_REGISTRATIONS)
      .where('eventRegistrationId', '==', parsed.data.eventRegistrationId.toUpperCase())
      .limit(1)
      .get();
    if (lookupSnap.empty) {
      throw new HttpsError('not-found', 'Event Registration ID not found.');
    }
    registrationId = lookupSnap.docs[0].id;
  }

  const regRef = adminDb.collection(COLLECTIONS.EVENT_REGISTRATIONS).doc(registrationId);
  const checkInRef = adminDb.collection(COLLECTIONS.EVENT_CHECKINS).doc();
  let checkedInReg: EventRegistrationDocument | null = null;

  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(regRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Event registration not found.');
    }
    const reg = snap.data() as EventRegistrationDocument;

    if (expectedEventId && reg.eventId !== expectedEventId) {
      throw new HttpsError('failed-precondition', 'Pass does not match the selected event.');
    }
    if (reg.registrationStatus === 'CHECKED_IN') {
      throw new HttpsError('already-exists', `Duplicate check-in prevented. Already checked in.`);
    }
    if (reg.registrationStatus !== 'CONFIRMED' || reg.paymentStatus !== 'SUCCESS') {
      throw new HttpsError(
        'failed-precondition',
        `Cannot check in registration with status ${reg.registrationStatus}.`
      );
    }

    const checkInDoc: EventCheckInDocument = {
      checkInId: checkInRef.id,
      eventId: reg.eventId,
      registrationId: reg.registrationId,
      eventRegistrationId: reg.eventRegistrationId ?? reg.registrationId,
      userUid: reg.userUid,
      matrimonyId: reg.matrimonyId,
      participantType: reg.participantType,
      checkedInBy: adminUid,
      checkedInAt: FieldValue.serverTimestamp() as unknown as string,
    };

    tx.set(checkInRef, checkInDoc);
    tx.update(regRef, {
      registrationStatus: 'CHECKED_IN',
      checkedInAt: FieldValue.serverTimestamp(),
      checkedInBy: adminUid,
      updatedAt: FieldValue.serverTimestamp(),
    });

    checkedInReg = { ...reg, registrationStatus: 'CHECKED_IN' };
  });

  const regFinal = checkedInReg as EventRegistrationDocument | null;
  if (regFinal) {
    await dispatchUserNotification({
      uid: regFinal.userUid,
      type: 'EVENT_CHECKED_IN',
      category: 'EVENT',
      titleEn: `Checked In: ${regFinal.eventName}`,
      titleTa: `நிகழ்வு வருகை பதிவு: ${regFinal.eventName}`,
      bodyEn: `Welcome! Your entry pass (${regFinal.eventRegistrationId}) was verified at the venue.`,
      bodyTa: `நல்வரவு! உங்கள் நுழைவுச்சீட்டு (${regFinal.eventRegistrationId}) சரிபார்க்கப்பட்டது.`,
      link: `/member/events/registrations`,
      dedupeKey: `evt_checkin_${registrationId}`,
    });
  }

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'EVENT_PARTICIPANT_CHECKED_IN',
    targetCollection: COLLECTIONS.EVENT_CHECKINS,
    targetId: checkInRef.id,
    metadata: { registrationId, eventRegistrationId: regFinal?.eventRegistrationId ?? null },
  });

  return {
    ok: true,
    checkInId: checkInRef.id,
    registration: regFinal,
  };
}

export async function processEventRefundHandler(adminUid: string, rawInput: unknown) {
  const parsed = refundEventPaymentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Valid refund details are required.');
  }
  const { paymentId, refundReference, reason } = parsed.data;
  const payRef = adminDb.collection(COLLECTIONS.EVENT_PAYMENTS).doc(paymentId);

  let targetUid = '';
  let eventName = '';

  await adminDb.runTransaction(async (tx) => {
    const paySnap = await tx.get(payRef);
    if (!paySnap.exists) {
      throw new HttpsError('not-found', 'Event payment record not found.');
    }
    const pay = paySnap.data() as EventPaymentDocument;
    if (pay.paymentStatus !== 'SUCCESS' && pay.paymentStatus !== 'REFUNDED') {
      throw new HttpsError('failed-precondition', 'Only successful payments can be refunded.');
    }
    if (pay.refundStatus === 'PROCESSED') {
      throw new HttpsError('already-exists', 'Refund has already been processed.');
    }

    targetUid = pay.userUid;
    const regRef = adminDb.collection(COLLECTIONS.EVENT_REGISTRATIONS).doc(pay.registrationId);
    const regSnap = await tx.get(regRef);
    if (regSnap.exists) {
      const reg = regSnap.data() as EventRegistrationDocument;
      eventName = reg.eventName;
      tx.update(regRef, {
        registrationStatus: 'REFUNDED',
        paymentStatus: 'REFUNDED' as PaymentStatus,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    tx.update(payRef, {
      paymentStatus: 'REFUNDED' as PaymentStatus,
      refundStatus: 'PROCESSED',
      refundAmount: pay.amountInr,
      refundReference,
      refundReason: reason,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  if (targetUid) {
    await dispatchUserNotification({
      uid: targetUid,
      type: 'PAYMENT_SUCCESS',
      category: 'PAYMENT',
      titleEn: `Event Refund Processed: ${eventName}`,
      titleTa: `நிகழ்வு கட்டணம் திருப்பிச் செலுத்தப்பட்டது`,
      bodyEn: `Refund reference ${refundReference} has been processed for your cancelled event registration.`,
      bodyTa: `ரத்து செய்யப்பட்ட நிகழ்வு கட்டணம் திருப்பிச் செலுத்தப்பட்டது (${refundReference}).`,
      link: '/member/events/registrations',
    });
  }

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'EVENT_REFUND_PROCESSED',
    targetCollection: COLLECTIONS.EVENT_PAYMENTS,
    targetId: paymentId,
    metadata: { refundReference, reason },
  });

  return { ok: true, paymentId, refundStatus: 'PROCESSED' as const };
}
