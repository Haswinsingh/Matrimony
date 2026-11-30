import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { adminDb, FieldValue } from '../config/firebase';
import { COLLECTIONS } from '../config/constants';
import { writeAuditLog } from '../utils/audit';
import { sanitizeForMemberDiscovery } from '../search/searchService';
import { dispatchUserNotification } from '../notifications/notificationService';
import {
  buildConversationId,
  buildWhatsAppConsentId,
  getPrivacySettingsDoc,
} from '../messaging/messagingService';
import type {
  AuthorizedContactDetails,
  ContactRequestDocument,
  ConversationDocument,
  MemberDiscoveryProfile,
  ProfilePrivateDocument,
  PublicProfileDocument,
  ReportDocument,
  UserDocument,
  WhatsAppConsentDocument,
} from '../types/domain';

const CONTACT_REQUEST_DAILY_LIMIT = 10;
const RATE_LIMIT_WINDOW_MS = 24 * 60 * 60 * 1000;

export const sendContactRequestSchema = z.object({
  targetUid: z.string().trim().min(4).max(128),
  message: z.string().trim().min(5, 'Please include a short introductory message.').max(400),
});

export const respondContactRequestSchema = z.object({
  requestId: z.string().trim().min(4).max(128),
  action: z.enum(['ACCEPT', 'REJECT']),
});

export const requestIdSchema = z.object({
  requestId: z.string().trim().min(4).max(128),
});

export const targetUidSchema = z.object({
  targetUid: z.string().trim().min(4).max(128),
});

export const listRequestsSchema = z.object({
  status: z.enum(['ALL', 'PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED']).default('ALL'),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const reportMemberSchema = z.object({
  targetUid: z.string().trim().min(4).max(128),
  reason: z.enum(['FAKE_PROFILE', 'INAPPROPRIATE_CONTENT', 'INAPPROPRIATE_MESSAGE', 'HARASSMENT', 'SCAM', 'OTHER']),
  description: z.string().trim().min(10, 'Please describe the issue (min 10 characters).').max(600),
});

async function assertApprovedActiveMember(uid: string): Promise<{
  user: UserDocument;
  profile: PublicProfileDocument;
}> {
  const [userSnap, profileSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.USERS).doc(uid).get(),
    adminDb.collection(COLLECTIONS.PROFILES).doc(uid).get(),
  ]);

  if (!userSnap.exists) {
    throw new HttpsError('failed-precondition', 'User account is not initialized.');
  }
  const user = userSnap.data() as UserDocument;
  if (user.accountStatus !== 'ACTIVE') {
    throw new HttpsError('permission-denied', 'Suspended or deactivated accounts cannot perform this action.');
  }
  if (user.role !== 'BRIDE' && user.role !== 'GROOM') {
    throw new HttpsError('permission-denied', 'Only Bride or Groom members can use contact requests.');
  }

  if (!profileSnap.exists) {
    throw new HttpsError('failed-precondition', 'Complete and approve your profile before contacting members.');
  }
  const profile = profileSnap.data() as PublicProfileDocument;
  if (profile.status !== 'APPROVED') {
    throw new HttpsError('failed-precondition', 'Only approved members can send or receive contact requests.');
  }
  return { user, profile };
}

function isMutuallyBlocked(a: UserDocument, b: UserDocument): boolean {
  return Boolean(a.blockedUids?.includes(b.uid) || b.blockedUids?.includes(a.uid));
}

async function findPairContactRequests(uidA: string, uidB: string): Promise<ContactRequestDocument[]> {
  const [sentSnap, receivedSnap] = await Promise.all([
    adminDb
      .collection(COLLECTIONS.CONTACT_REQUESTS)
      .where('senderUid', '==', uidA)
      .where('receiverUid', '==', uidB)
      .get(),
    adminDb
      .collection(COLLECTIONS.CONTACT_REQUESTS)
      .where('senderUid', '==', uidB)
      .where('receiverUid', '==', uidA)
      .get(),
  ]);
  return [
    ...sentSnap.docs.map((d) => d.data() as ContactRequestDocument),
    ...receivedSnap.docs.map((d) => d.data() as ContactRequestDocument),
  ];
}

function buildWhatsAppLink(rawPhone: string | null | undefined, matrimonyId: string | null): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, '');
  const e164 = digits.length === 10 ? `91${digits}` : digits;
  if (e164.length < 10) return null;
  const text = encodeURIComponent(
    `Vanakkam! Connecting via Thirumana Sangamam regarding profile ${matrimonyId ?? ''}.`
  );
  return `https://wa.me/${e164}?text=${text}`;
}

export async function sendContactRequestHandler(callerUid: string, rawInput: unknown) {
  const parsed = sendContactRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid request payload.');
  }
  const { targetUid, message } = parsed.data;

  if (targetUid === callerUid) {
    throw new HttpsError('invalid-argument', 'You cannot send a contact request to yourself.');
  }

  const caller = await assertApprovedActiveMember(callerUid);

  const [targetUserSnap, targetProfileSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.USERS).doc(targetUid).get(),
    adminDb.collection(COLLECTIONS.PROFILES).doc(targetUid).get(),
  ]);
  if (!targetUserSnap.exists || !targetProfileSnap.exists) {
    throw new HttpsError('not-found', 'Recipient member not found.');
  }
  const targetUser = targetUserSnap.data() as UserDocument;
  const targetProfile = targetProfileSnap.data() as PublicProfileDocument;

  if (targetUser.accountStatus !== 'ACTIVE' || targetProfile.status !== 'APPROVED' || !targetProfile.isDiscoverable) {
    throw new HttpsError('failed-precondition', 'Recipient profile is not accepting requests.');
  }

  if (isMutuallyBlocked(caller.user, targetUser)) {
    throw new HttpsError('permission-denied', 'Cannot send contact request due to a block restriction.');
  }

  const targetPrivacy = await getPrivacySettingsDoc(targetUid);
  if (targetPrivacy.whoCanSendRequests === 'NONE') {
    throw new HttpsError('permission-denied', 'This member has disabled incoming contact requests.');
  }
  if (
    targetPrivacy.whoCanSendRequests === 'OPPOSITE_GENDER_ONLY' &&
    caller.profile.gender === targetProfile.gender
  ) {
    throw new HttpsError('permission-denied', 'This member accepts requests only from opposite gender profiles.');
  }

  const existingPair = await findPairContactRequests(callerUid, targetUid);
  const activeExisting = existingPair.find((r) => r.status === 'PENDING' || r.status === 'ACCEPTED');
  if (activeExisting) {
    throw new HttpsError(
      'already-exists',
      activeExisting.status === 'ACCEPTED'
        ? 'Contact request is already accepted between you and this member.'
        : 'A pending contact request already exists between you and this member.'
    );
  }

  // Rate limit + request creation inside Firestore transaction
  const rateRef = adminDb.collection('rateLimits').doc(`contactReq_${callerUid}`);
  const reqRef = adminDb.collection(COLLECTIONS.CONTACT_REQUESTS).doc();
  const nowMs = Date.now();

  await adminDb.runTransaction(async (tx) => {
    const rateSnap = await tx.get(rateRef);
    const prevTimestamps: number[] = rateSnap.exists
      ? ((rateSnap.data()?.timestamps as number[] | undefined) ?? []).filter(
          (ts) => nowMs - ts < RATE_LIMIT_WINDOW_MS
        )
      : [];

    if (prevTimestamps.length >= CONTACT_REQUEST_DAILY_LIMIT) {
      throw new HttpsError(
        'resource-exhausted',
        'Daily contact request limit reached (10 per 24 hours). Please try again later.'
      );
    }

    tx.set(
      rateRef,
      {
        uid: callerUid,
        timestamps: [...prevTimestamps, nowMs],
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(reqRef, {
      requestId: reqRef.id,
      senderUid: callerUid,
      receiverUid: targetUid,
      senderMatrimonyId: caller.profile.matrimonyId ?? callerUid,
      receiverMatrimonyId: targetProfile.matrimonyId ?? targetUid,
      message,
      status: 'PENDING',
      revokedReason: null,
      respondedAt: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  // Server-side notification (zero private phone/email inside notification)
  await dispatchUserNotification({
    uid: targetUid,
    type: 'CONTACT_REQUEST',
    category: 'CONTACT',
    titleEn: `New Contact Request from ${caller.profile.matrimonyId ?? 'Member'}`,
    titleTa: `${caller.profile.matrimonyId ?? 'உறுப்பினர்'} இடமிருந்து புதிய தொடர்பு கோரிக்கை`,
    bodyEn: `${caller.profile.fullName} has expressed interest in connecting with your family.`,
    bodyTa: `${caller.profile.fullName} உங்கள் குடும்பத்துடன் தொடர்பு கொள்ள விருப்பம் தெரிவித்துள்ளார்.`,
    link: '/member/requests',
    dedupeKey: `contact_req_${reqRef.id}`,
  });

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: caller.user.role,
    action: 'CONTACT_REQUEST_SENT',
    targetCollection: COLLECTIONS.CONTACT_REQUESTS,
    targetId: reqRef.id,
    metadata: { receiverUid: targetUid },
  });

  return { ok: true, requestId: reqRef.id, status: 'PENDING' as const };
}

export async function getIncomingContactRequestsHandler(callerUid: string, rawInput: unknown) {
  const caller = await assertApprovedActiveMember(callerUid);
  const parsed = listRequestsSchema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid filter parameters.');
  }
  const { status, limit, offset } = parsed.data;

  const snap = await adminDb
    .collection(COLLECTIONS.CONTACT_REQUESTS)
    .where('receiverUid', '==', callerUid)
    .orderBy('createdAt', 'desc')
    .limit(100)
    .get();

  const items: Array<{
    request: ContactRequestDocument;
    peerProfile: MemberDiscoveryProfile | null;
  }> = [];

  for (const d of snap.docs) {
    const req = d.data() as ContactRequestDocument;
    if (status !== 'ALL' && req.status !== status) continue;
    if (caller.user.blockedUids?.includes(req.senderUid)) continue;

    const peerSnap = await adminDb.collection(COLLECTIONS.PROFILES).doc(req.senderUid).get();
    const peerUserSnap = await adminDb.collection(COLLECTIONS.USERS).doc(req.senderUid).get();
    const peerUser = peerUserSnap.exists ? (peerUserSnap.data() as UserDocument) : null;
    if (peerUser?.blockedUids?.includes(callerUid)) continue;

    const peerProfile = peerSnap.exists
      ? sanitizeForMemberDiscovery(peerSnap.data() as PublicProfileDocument)
      : null;

    items.push({ request: req, peerProfile });
  }

  return {
    items: items.slice(offset, offset + limit),
    totalCount: items.length,
  };
}

export async function getOutgoingContactRequestsHandler(callerUid: string, rawInput: unknown) {
  const caller = await assertApprovedActiveMember(callerUid);
  const parsed = listRequestsSchema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid filter parameters.');
  }
  const { status, limit, offset } = parsed.data;

  const snap = await adminDb
    .collection(COLLECTIONS.CONTACT_REQUESTS)
    .where('senderUid', '==', callerUid)
    .orderBy('createdAt', 'desc')
    .limit(100)
    .get();

  const items: Array<{
    request: ContactRequestDocument;
    peerProfile: MemberDiscoveryProfile | null;
  }> = [];

  for (const d of snap.docs) {
    const req = d.data() as ContactRequestDocument;
    if (status !== 'ALL' && req.status !== status) continue;
    if (caller.user.blockedUids?.includes(req.receiverUid)) continue;

    const peerSnap = await adminDb.collection(COLLECTIONS.PROFILES).doc(req.receiverUid).get();
    const peerUserSnap = await adminDb.collection(COLLECTIONS.USERS).doc(req.receiverUid).get();
    const peerUser = peerUserSnap.exists ? (peerUserSnap.data() as UserDocument) : null;
    if (peerUser?.blockedUids?.includes(callerUid)) continue;

    const peerProfile = peerSnap.exists
      ? sanitizeForMemberDiscovery(peerSnap.data() as PublicProfileDocument)
      : null;

    items.push({ request: req, peerProfile });
  }

  return {
    items: items.slice(offset, offset + limit),
    totalCount: items.length,
  };
}

export async function respondToContactRequestHandler(callerUid: string, rawInput: unknown) {
  const parsed = respondContactRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid requestId and action (ACCEPT | REJECT) are required.');
  }
  const { requestId, action } = parsed.data;

  const receiver = await assertApprovedActiveMember(callerUid);
  const reqRef = adminDb.collection(COLLECTIONS.CONTACT_REQUESTS).doc(requestId);
  let senderUid = '';
  let conversationId: string | null = null;

  await adminDb.runTransaction(async (tx) => {
    const reqSnap = await tx.get(reqRef);
    if (!reqSnap.exists) {
      throw new HttpsError('not-found', 'Contact request not found.');
    }
    const reqDoc = reqSnap.data() as ContactRequestDocument;
    if (reqDoc.receiverUid !== callerUid) {
      throw new HttpsError('permission-denied', 'Only the recipient can respond to this request.');
    }
    if (reqDoc.status !== 'PENDING') {
      throw new HttpsError('failed-precondition', `Request is already ${reqDoc.status}.`);
    }

    senderUid = reqDoc.senderUid;
    const [senderUserSnap, senderProfileSnap] = await Promise.all([
      tx.get(adminDb.collection(COLLECTIONS.USERS).doc(senderUid)),
      tx.get(adminDb.collection(COLLECTIONS.PROFILES).doc(senderUid)),
    ]);
    if (!senderUserSnap.exists || !senderProfileSnap.exists) {
      throw new HttpsError('not-found', 'Sender member no longer exists.');
    }
    const senderUser = senderUserSnap.data() as UserDocument;
    const senderProfile = senderProfileSnap.data() as PublicProfileDocument;

    if (senderUser.accountStatus !== 'ACTIVE' || senderProfile.status !== 'APPROVED') {
      throw new HttpsError('failed-precondition', 'Sender account is no longer active or approved.');
    }
    if (isMutuallyBlocked(receiver.user, senderUser)) {
      throw new HttpsError('permission-denied', 'Cannot respond due to block restriction.');
    }

    if (action === 'ACCEPT') {
      conversationId = buildConversationId(senderUid, callerUid);
      const convRef = adminDb.collection(COLLECTIONS.CONVERSATIONS).doc(conversationId);
      const convSnap = await tx.get(convRef);
      const sortedUids = [senderUid, callerUid].sort() as [string, string];

      if (!convSnap.exists) {
        tx.set(convRef, {
          conversationId,
          participantUids: sortedUids,
          participantMatrimonyIds: {
            [senderUid]: senderProfile.matrimonyId ?? null,
            [callerUid]: receiver.profile.matrimonyId ?? null,
          },
          participantNames: {
            [senderUid]: senderProfile.fullName,
            [callerUid]: receiver.profile.fullName,
          },
          participantPhotos: {
            [senderUid]: senderProfile.mainPhotoUrl ?? null,
            [callerUid]: receiver.profile.mainPhotoUrl ?? null,
          },
          contactRequestId: requestId,
          lastMessage: '',
          lastMessageType: 'TEXT',
          lastMessageAt: null,
          lastMessageSenderUid: null,
          unreadCounts: {
            [senderUid]: 0,
            [callerUid]: 0,
          },
          conversationStatus: 'ACTIVE',
          endedBy: null,
          endedAt: null,
          blockedBy: null,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      } else {
        const existingConv = convSnap.data() as ConversationDocument;
        if (existingConv.conversationStatus !== 'BLOCKED') {
          tx.update(convRef, {
            conversationStatus: 'ACTIVE',
            contactRequestId: requestId,
            endedBy: null,
            endedAt: null,
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
      }
    }

    tx.update(reqRef, {
      status: action === 'ACCEPT' ? 'ACCEPTED' : 'REJECTED',
      respondedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  await dispatchUserNotification({
    uid: senderUid,
    type: action === 'ACCEPT' ? 'CONTACT_ACCEPTED' : 'CONTACT_REJECTED',
    category: 'CONTACT',
    titleEn:
      action === 'ACCEPT'
        ? `Contact Request Accepted by ${receiver.profile.matrimonyId ?? 'Member'}`
        : `Contact Request Declined`,
    titleTa:
      action === 'ACCEPT'
        ? `${receiver.profile.matrimonyId ?? 'உறுப்பினர்'} தொடர்பு கோரிக்கையை ஏற்றுக்கொண்டார்`
        : `தொடர்பு கோரிக்கை நிராகரிக்கப்பட்டது`,
    bodyEn:
      action === 'ACCEPT'
        ? `${receiver.profile.fullName} accepted your contact request. You can now chat privately or open Contact Requests to view authorized details.`
        : `Your contact request was respectfully declined.`,
    bodyTa:
      action === 'ACCEPT'
        ? `${receiver.profile.fullName} உங்கள் கோரிக்கையை ஏற்றுக்கொண்டார். இப்போது தனிப்பட்ட முறையில் உரையாடலாம்.`
        : `உங்கள் தொடர்பு கோரிக்கை ஏற்கப்படவில்லை.`,
    link: action === 'ACCEPT' && conversationId ? `/member/messages?conversationId=${conversationId}` : '/member/requests',
    dedupeKey: `contact_resp_${requestId}_${action}`,
  });

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: receiver.user.role,
    action: action === 'ACCEPT' ? 'CONTACT_REQUEST_ACCEPTED' : 'CONTACT_REQUEST_REJECTED',
    targetCollection: COLLECTIONS.CONTACT_REQUESTS,
    targetId: requestId,
    metadata: { senderUid, conversationId },
  });

  return {
    ok: true,
    requestId,
    status: action === 'ACCEPT' ? ('ACCEPTED' as const) : ('REJECTED' as const),
    conversationId,
  };
}

export async function cancelContactRequestHandler(callerUid: string, rawInput: unknown) {
  const parsed = requestIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid requestId is required.');
  }
  const { requestId } = parsed.data;
  const sender = await assertApprovedActiveMember(callerUid);

  const reqRef = adminDb.collection(COLLECTIONS.CONTACT_REQUESTS).doc(requestId);
  let receiverUid = '';

  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(reqRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Contact request not found.');
    }
    const reqDoc = snap.data() as ContactRequestDocument;
    if (reqDoc.senderUid !== callerUid) {
      throw new HttpsError('permission-denied', 'Only the sender can cancel this contact request.');
    }
    if (reqDoc.status !== 'PENDING') {
      throw new HttpsError('failed-precondition', `Only PENDING requests can be cancelled (current: ${reqDoc.status}).`);
    }
    receiverUid = reqDoc.receiverUid;
    tx.update(reqRef, {
      status: 'CANCELLED',
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  await dispatchUserNotification({
    uid: receiverUid,
    type: 'CONTACT_CANCELLED',
    category: 'CONTACT',
    titleEn: 'Contact Request Withdrawn',
    titleTa: 'தொடர்பு கோரிக்கை திரும்பப் பெறப்பட்டது',
    bodyEn: `${sender.profile.matrimonyId ?? 'A member'} cancelled a pending contact request.`,
    bodyTa: `${sender.profile.matrimonyId ?? 'உறுப்பினர்'} நிலுவையில் இருந்த கோரிக்கையை ரத்து செய்தார்.`,
    link: '/member/requests',
    dedupeKey: `contact_cancel_${requestId}`,
  });

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: sender.user.role,
    action: 'CONTACT_REQUEST_CANCELLED',
    targetCollection: COLLECTIONS.CONTACT_REQUESTS,
    targetId: requestId,
    metadata: { receiverUid },
  });

  return { ok: true, requestId, status: 'CANCELLED' as const };
}

export async function getContactAccessStatusHandler(callerUid: string, rawInput: unknown) {
  const caller = await assertApprovedActiveMember(callerUid);
  const parsed = targetUidSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }
  const { targetUid } = parsed.data;

  const targetUserSnap = await adminDb.collection(COLLECTIONS.USERS).doc(targetUid).get();
  if (!targetUserSnap.exists) {
    return { status: 'NONE', direction: null, canRevealContact: false, requestId: null };
  }
  const targetUser = targetUserSnap.data() as UserDocument;
  if (isMutuallyBlocked(caller.user, targetUser)) {
    return { status: 'BLOCKED', direction: null, canRevealContact: false, requestId: null };
  }

  const pair = await findPairContactRequests(callerUid, targetUid);
  const accepted = pair.find((r) => r.status === 'ACCEPTED');
  if (accepted) {
    return {
      status: 'ACCEPTED',
      direction: accepted.senderUid === callerUid ? 'SENT' : 'RECEIVED',
      canRevealContact: targetUser.accountStatus === 'ACTIVE',
      requestId: accepted.requestId,
    };
  }

  const pending = pair.find((r) => r.status === 'PENDING');
  if (pending) {
    return {
      status: 'PENDING',
      direction: pending.senderUid === callerUid ? 'SENT' : 'RECEIVED',
      canRevealContact: false,
      requestId: pending.requestId,
    };
  }

  const latest = pair[0];
  return {
    status: latest ? latest.status : 'NONE',
    direction: latest ? (latest.senderUid === callerUid ? 'SENT' : 'RECEIVED') : null,
    canRevealContact: false,
    requestId: latest ? latest.requestId : null,
  };
}

export async function getAuthorizedContactDetailsHandler(
  callerUid: string,
  rawInput: unknown
): Promise<AuthorizedContactDetails> {
  const caller = await assertApprovedActiveMember(callerUid);
  const parsed = targetUidSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }
  const { targetUid } = parsed.data;

  const [targetUserSnap, targetProfileSnap, targetPrivateSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.USERS).doc(targetUid).get(),
    adminDb.collection(COLLECTIONS.PROFILES).doc(targetUid).get(),
    adminDb.collection(COLLECTIONS.PROFILE_PRIVATE).doc(targetUid).get(),
  ]);

  if (!targetUserSnap.exists || !targetProfileSnap.exists || !targetPrivateSnap.exists) {
    throw new HttpsError('not-found', 'Member contact details are unavailable.');
  }

  const targetUser = targetUserSnap.data() as UserDocument;
  const targetProfile = targetProfileSnap.data() as PublicProfileDocument;
  const targetPrivate = targetPrivateSnap.data() as ProfilePrivateDocument;

  if (targetUser.accountStatus !== 'ACTIVE' || targetProfile.status !== 'APPROVED') {
    throw new HttpsError('permission-denied', 'Contact details are unavailable because the account is inactive or unapproved.');
  }

  if (isMutuallyBlocked(caller.user, targetUser)) {
    throw new HttpsError('permission-denied', 'Contact access is revoked due to a block.');
  }

  const pair = await findPairContactRequests(callerUid, targetUid);
  const accepted = pair.find((r) => r.status === 'ACCEPTED');
  if (!accepted) {
    throw new HttpsError(
      'permission-denied',
      'Contact details can only be viewed after a contact request is accepted.'
    );
  }

  const [targetPrivacy, callerPrivacy] = await Promise.all([
    getPrivacySettingsDoc(targetUid),
    getPrivacySettingsDoc(callerUid),
  ]);

  if (targetPrivate.contactVisibility === 'HIDDEN' || !targetPrivacy.allowPhoneShare) {
    throw new HttpsError(
      'permission-denied',
      'This member has currently set their contact visibility to Hidden.'
    );
  }

  const convId = buildConversationId(callerUid, targetUid);
  const [callerConsentSnap, targetConsentSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.WHATSAPP_CONSENTS).doc(buildWhatsAppConsentId(convId, callerUid)).get(),
    adminDb.collection(COLLECTIONS.WHATSAPP_CONSENTS).doc(buildWhatsAppConsentId(convId, targetUid)).get(),
  ]);
  const callerConsented =
    callerConsentSnap.exists && (callerConsentSnap.data() as WhatsAppConsentDocument).consentStatus === 'GRANTED';
  const targetConsented =
    targetConsentSnap.exists && (targetConsentSnap.data() as WhatsAppConsentDocument).consentStatus === 'GRANTED';

  const whatsappAllowed =
    Boolean(targetPrivate.allowWhatsAppOnAccept) &&
    callerPrivacy.allowWhatsApp &&
    targetPrivacy.allowWhatsApp &&
    callerConsented &&
    targetConsented;

  const whatsappLink = whatsappAllowed
    ? buildWhatsAppLink(targetPrivate.whatsappNumber || targetPrivate.mobileNumber, targetProfile.matrimonyId)
    : null;

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: caller.user.role,
    action: 'CONTACT_DETAILS_ACCESSED',
    targetCollection: COLLECTIONS.PROFILE_PRIVATE,
    targetId: targetUid,
    metadata: { requestId: accepted.requestId, whatsappAllowed },
  });

  return {
    uid: targetUid,
    matrimonyId: targetProfile.matrimonyId,
    fullName: targetProfile.fullName,
    mobileNumber: targetPrivate.mobileNumber,
    email: targetPrivate.email,
    whatsappAllowed,
    whatsappLink,
  };
}

export async function blockMemberHandler(callerUid: string, rawInput: unknown) {
  const parsed = targetUidSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }
  const { targetUid } = parsed.data;
  if (targetUid === callerUid) {
    throw new HttpsError('invalid-argument', 'You cannot block yourself.');
  }

  const callerRef = adminDb.collection(COLLECTIONS.USERS).doc(callerUid);
  const callerSnap = await callerRef.get();
  if (!callerSnap.exists) {
    throw new HttpsError('failed-precondition', 'Account not initialized.');
  }

  const pair = await findPairContactRequests(callerUid, targetUid);
  const conversationId = buildConversationId(callerUid, targetUid);
  const convRef = adminDb.collection(COLLECTIONS.CONVERSATIONS).doc(conversationId);

  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(callerRef);
    const convSnap = await tx.get(convRef);
    const user = snap.data() as UserDocument;
    const nextBlocked = Array.from(new Set([...(user.blockedUids ?? []), targetUid]));
    tx.update(callerRef, {
      blockedUids: nextBlocked,
      updatedAt: FieldValue.serverTimestamp(),
    });

    // Immediately revoke any pending or accepted contact access between these users
    for (const req of pair) {
      if (req.status === 'PENDING' || req.status === 'ACCEPTED') {
        tx.update(adminDb.collection(COLLECTIONS.CONTACT_REQUESTS).doc(req.requestId), {
          status: 'BLOCKED',
          revokedReason: 'BLOCKED',
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    }

    if (convSnap.exists) {
      tx.update(convRef, {
        conversationStatus: 'BLOCKED',
        blockedBy: callerUid,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    for (const memberUid of [callerUid, targetUid]) {
      const consentRef = adminDb
        .collection(COLLECTIONS.WHATSAPP_CONSENTS)
        .doc(buildWhatsAppConsentId(conversationId, memberUid));
      const cSnap = await tx.get(consentRef);
      if (cSnap.exists) {
        tx.update(consentRef, {
          consentStatus: 'REVOKED',
          revokedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    }
  });

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: (callerSnap.data() as UserDocument).role,
    action: 'MEMBER_BLOCKED',
    targetCollection: COLLECTIONS.USERS,
    targetId: targetUid,
  });

  return { ok: true, blockedUid: targetUid };
}

export async function unblockMemberHandler(callerUid: string, rawInput: unknown) {
  const parsed = targetUidSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }
  const { targetUid } = parsed.data;
  const callerRef = adminDb.collection(COLLECTIONS.USERS).doc(callerUid);
  const callerSnap = await callerRef.get();
  if (!callerSnap.exists) {
    throw new HttpsError('failed-precondition', 'Account not initialized.');
  }

  const user = callerSnap.data() as UserDocument;
  const nextBlocked = (user.blockedUids ?? []).filter((id) => id !== targetUid);
  await callerRef.update({
    blockedUids: nextBlocked,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: user.role,
    action: 'MEMBER_UNBLOCKED',
    targetCollection: COLLECTIONS.USERS,
    targetId: targetUid,
  });

  return { ok: true, unblockedUid: targetUid };
}

export async function getBlockedMembersHandler(callerUid: string) {
  const callerSnap = await adminDb.collection(COLLECTIONS.USERS).doc(callerUid).get();
  if (!callerSnap.exists) return { items: [] };
  const blockedUids = (callerSnap.data() as UserDocument).blockedUids ?? [];

  const items: Array<{ uid: string; matrimonyId: string | null; fullName: string }> = [];
  for (const uid of blockedUids) {
    const profSnap = await adminDb.collection(COLLECTIONS.PROFILES).doc(uid).get();
    const prof = profSnap.exists ? (profSnap.data() as PublicProfileDocument) : null;
    items.push({
      uid,
      matrimonyId: prof?.matrimonyId ?? null,
      fullName: prof?.fullName ?? 'Member',
    });
  }
  return { items };
}

export async function reportMemberHandler(callerUid: string, rawInput: unknown) {
  const parsed = reportMemberSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid report.');
  }
  const { targetUid, reason, description } = parsed.data;
  if (targetUid === callerUid) {
    throw new HttpsError('invalid-argument', 'You cannot report your own profile.');
  }

  const callerSnap = await adminDb.collection(COLLECTIONS.USERS).doc(callerUid).get();
  if (!callerSnap.exists || (callerSnap.data() as UserDocument).accountStatus !== 'ACTIVE') {
    throw new HttpsError('permission-denied', 'Active member account required.');
  }

  const targetProfileSnap = await adminDb.collection(COLLECTIONS.PROFILES).doc(targetUid).get();
  if (!targetProfileSnap.exists) {
    throw new HttpsError('not-found', 'Reported profile not found.');
  }
  const targetProfile = targetProfileSnap.data() as PublicProfileDocument;

  // Prevent duplicate open complaints from same reporter on same profile
  const existingOpen = await adminDb
    .collection(COLLECTIONS.REPORTS)
    .where('reporterUid', '==', callerUid)
    .where('reportedUid', '==', targetUid)
    .where('status', '==', 'OPEN')
    .limit(1)
    .get();

  if (!existingOpen.empty) {
    throw new HttpsError('already-exists', 'You already have an open report for this profile.');
  }

  const reportRef = adminDb.collection(COLLECTIONS.REPORTS).doc();
  await reportRef.set({
    reportId: reportRef.id,
    reporterUid: callerUid,
    reportedUid: targetUid,
    reportedMatrimonyId: targetProfile.matrimonyId ?? targetUid,
    reason,
    description,
    status: 'OPEN',
    adminNotes: null,
    resolvedBy: null,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: (callerSnap.data() as UserDocument).role,
    action: 'MEMBER_REPORTED',
    targetCollection: COLLECTIONS.REPORTS,
    targetId: reportRef.id,
    metadata: { reportedUid: targetUid, reason },
  });

  return { ok: true, reportId: reportRef.id };
}

export async function getMySubmittedReportsHandler(callerUid: string) {
  const snap = await adminDb
    .collection(COLLECTIONS.REPORTS)
    .where('reporterUid', '==', callerUid)
    .orderBy('createdAt', 'desc')
    .limit(50)
    .get();

  // Never expose internal adminNotes to members
  const items = snap.docs.map((d) => {
    const r = d.data() as ReportDocument;
    return {
      reportId: r.reportId,
      reportedMatrimonyId: r.reportedMatrimonyId,
      reason: r.reason,
      description: r.description,
      status: r.status,
      createdAt: r.createdAt,
    };
  });

  return { items };
}
