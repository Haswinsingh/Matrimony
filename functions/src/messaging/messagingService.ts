import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { adminDb, FieldValue } from '../config/firebase';
import { COLLECTIONS } from '../config/constants';
import { writeAuditLog } from '../utils/audit';
import { dispatchUserNotification } from '../notifications/notificationService';
import { buildClickToWhatsAppUrl } from './whatsappCloudService';
import type {
  ContactRequestDocument,
  ConversationDocument,
  MemberPresenceDocument,
  MessageDocument,
  PrivacySettingsDocument,
  ProfilePrivateDocument,
  PublicProfileDocument,
  UserDocument,
  WhatsAppConsentDocument,
} from '../types/domain';

const MESSAGE_RATE_WINDOW_MS = 10 * 60 * 1000;
const MESSAGE_RATE_LIMIT = 60;

export const conversationIdSchema = z.object({
  conversationId: z.string().trim().min(4).max(260),
});

export const openConversationSchema = z.object({
  targetUid: z.string().trim().min(4).max(128),
});

export const sendMessageSchema = z
  .object({
    conversationId: z.string().trim().min(4).max(260),
    messageType: z.enum(['TEXT', 'IMAGE']).default('TEXT'),
    messageText: z.string().trim().max(1500).default(''),
    attachmentPath: z.string().trim().max(400).nullable().optional(),
    attachmentUrl: z.string().trim().max(1000).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.messageType === 'TEXT' && val.messageText.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Message text cannot be empty.',
      });
    }
    if (val.messageType === 'IMAGE' && !val.attachmentPath) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'An image storage path is required for image messages.',
      });
    }
  });

export const getMessagesSchema = z.object({
  conversationId: z.string().trim().min(4).max(260),
  limit: z.coerce.number().int().min(1).max(100).default(40),
  beforeCreatedAt: z.string().trim().optional(),
});

export const markDeliveredSchema = z.object({
  conversationId: z.string().trim().min(4).max(260),
  messageIds: z.array(z.string().trim().min(2).max(128)).max(50).optional(),
});

export const deleteMessageSchema = z.object({
  messageId: z.string().trim().min(2).max(128),
  mode: z.enum(['FOR_ME', 'FOR_EVERYONE']).default('FOR_EVERYONE'),
});

export const endConversationSchema = z.object({
  conversationId: z.string().trim().min(4).max(260),
  reason: z.string().trim().max(240).optional(),
});

export const updatePrivacySettingsSchema = z.object({
  whoCanSendRequests: z.enum(['APPROVED_MEMBERS', 'OPPOSITE_GENDER_ONLY', 'NONE']).optional(),
  whoCanViewProfile: z.enum(['APPROVED_MEMBERS', 'ACCEPTED_ONLY', 'HIDDEN']).optional(),
  showOnlineStatus: z.boolean().optional(),
  showLastSeen: z.boolean().optional(),
  whoCanViewPhotos: z.enum(['APPROVED_MEMBERS', 'ACCEPTED_ONLY']).optional(),
  allowChatPhotos: z.boolean().optional(),
  allowWhatsApp: z.boolean().optional(),
  allowPhoneShare: z.boolean().optional(),
});

export const presenceUpdateSchema = z.object({
  online: z.boolean(),
});

export const whatsappRespondSchema = z.object({
  conversationId: z.string().trim().min(4).max(260),
  action: z.enum(['ACCEPT', 'REJECT']),
});

export function buildConversationId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('__');
}

export function buildWhatsAppConsentId(conversationId: string, memberUid: string): string {
  return `${conversationId}__${memberUid}`;
}

export function buildDefaultPrivacySettings(uid: string): PrivacySettingsDocument {
  return {
    uid,
    whoCanSendRequests: 'APPROVED_MEMBERS',
    whoCanViewProfile: 'APPROVED_MEMBERS',
    showOnlineStatus: true,
    showLastSeen: true,
    whoCanViewPhotos: 'APPROVED_MEMBERS',
    allowChatPhotos: true,
    allowWhatsApp: true,
    allowPhoneShare: true,
    updatedAt: new Date().toISOString(),
  };
}

export async function getPrivacySettingsDoc(uid: string): Promise<PrivacySettingsDocument> {
  const snap = await adminDb.collection(COLLECTIONS.PRIVACY_SETTINGS).doc(uid).get();
  if (!snap.exists) {
    return buildDefaultPrivacySettings(uid);
  }
  const data = snap.data() as Partial<PrivacySettingsDocument>;
  return {
    ...buildDefaultPrivacySettings(uid),
    ...data,
    uid,
  };
}

function isMutuallyBlocked(a: UserDocument, b: UserDocument): boolean {
  return Boolean(a.blockedUids?.includes(b.uid) || b.blockedUids?.includes(a.uid));
}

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
    throw new HttpsError('permission-denied', 'Only Bride or Groom members can use messaging.');
  }
  if (!profileSnap.exists) {
    throw new HttpsError('failed-precondition', 'Profile must be completed first.');
  }
  const profile = profileSnap.data() as PublicProfileDocument;
  if (profile.status !== 'APPROVED') {
    throw new HttpsError('failed-precondition', 'Only approved members can access private messaging.');
  }
  return { user, profile };
}

async function findAcceptedContactForPair(uidA: string, uidB: string): Promise<ContactRequestDocument | null> {
  const [sentSnap, recvSnap] = await Promise.all([
    adminDb
      .collection(COLLECTIONS.CONTACT_REQUESTS)
      .where('senderUid', '==', uidA)
      .where('receiverUid', '==', uidB)
      .where('status', '==', 'ACCEPTED')
      .limit(1)
      .get(),
    adminDb
      .collection(COLLECTIONS.CONTACT_REQUESTS)
      .where('senderUid', '==', uidB)
      .where('receiverUid', '==', uidA)
      .where('status', '==', 'ACCEPTED')
      .limit(1)
      .get(),
  ]);
  if (!sentSnap.empty) return sentSnap.docs[0].data() as ContactRequestDocument;
  if (!recvSnap.empty) return recvSnap.docs[0].data() as ContactRequestDocument;
  return null;
}

export async function ensureConversationForAcceptedContact(params: {
  requestId: string;
  senderUid: string;
  receiverUid: string;
  senderMatrimonyId: string | null;
  receiverMatrimonyId: string | null;
  senderName: string;
  receiverName: string;
  senderPhoto?: string | null;
  receiverPhoto?: string | null;
}): Promise<string> {
  const conversationId = buildConversationId(params.senderUid, params.receiverUid);
  const convRef = adminDb.collection(COLLECTIONS.CONVERSATIONS).doc(conversationId);
  const convSnap = await convRef.get();
  const sortedParticipants = [params.senderUid, params.receiverUid].sort() as [string, string];

  if (!convSnap.exists) {
    await convRef.set({
      conversationId,
      participantUids: sortedParticipants,
      participantMatrimonyIds: {
        [params.senderUid]: params.senderMatrimonyId,
        [params.receiverUid]: params.receiverMatrimonyId,
      },
      participantNames: {
        [params.senderUid]: params.senderName,
        [params.receiverUid]: params.receiverName,
      },
      participantPhotos: {
        [params.senderUid]: params.senderPhoto ?? null,
        [params.receiverUid]: params.receiverPhoto ?? null,
      },
      contactRequestId: params.requestId,
      lastMessage: 'Contact request accepted. You may begin a respectful conversation.',
      lastMessageType: 'SYSTEM',
      lastMessageAt: FieldValue.serverTimestamp(),
      lastMessageSenderUid: null,
      unreadCounts: {
        [params.senderUid]: 0,
        [params.receiverUid]: 0,
      },
      conversationStatus: 'ACTIVE',
      endedBy: null,
      endedAt: null,
      blockedBy: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  } else {
    const existing = convSnap.data() as ConversationDocument;
    if (existing.conversationStatus === 'ENDED') {
      await convRef.update({
        conversationStatus: 'ACTIVE',
        contactRequestId: params.requestId,
        endedBy: null,
        endedAt: null,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  }
  return conversationId;
}

export async function revokeConversationOnBlock(blockerUid: string, blockedUid: string): Promise<void> {
  const conversationId = buildConversationId(blockerUid, blockedUid);
  const convRef = adminDb.collection(COLLECTIONS.CONVERSATIONS).doc(conversationId);
  const convSnap = await convRef.get();
  if (convSnap.exists) {
    await convRef.update({
      conversationStatus: 'BLOCKED',
      blockedBy: blockerUid,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  for (const memberUid of [blockerUid, blockedUid]) {
    const consentRef = adminDb
      .collection(COLLECTIONS.WHATSAPP_CONSENTS)
      .doc(buildWhatsAppConsentId(conversationId, memberUid));
    const snap = await consentRef.get();
    if (snap.exists) {
      await consentRef.update({
        consentStatus: 'REVOKED',
        revokedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  }
}

async function assertActiveConversationAccess(callerUid: string, conversationId: string): Promise<{
  caller: { user: UserDocument; profile: PublicProfileDocument };
  peerUid: string;
  peerUser: UserDocument;
  peerProfile: PublicProfileDocument;
  conversation: ConversationDocument;
}> {
  const caller = await assertApprovedActiveMember(callerUid);
  const convSnap = await adminDb.collection(COLLECTIONS.CONVERSATIONS).doc(conversationId).get();
  if (!convSnap.exists) {
    throw new HttpsError('not-found', 'Conversation not found.');
  }
  const conversation = convSnap.data() as ConversationDocument;
  if (!conversation.participantUids.includes(callerUid)) {
    throw new HttpsError('permission-denied', 'You are not a participant in this conversation.');
  }

  const peerUid = conversation.participantUids.find((u) => u !== callerUid) ?? '';
  if (!peerUid) {
    throw new HttpsError('failed-precondition', 'Conversation peer could not be resolved.');
  }

  const [peerUserSnap, peerProfileSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.USERS).doc(peerUid).get(),
    adminDb.collection(COLLECTIONS.PROFILES).doc(peerUid).get(),
  ]);
  if (!peerUserSnap.exists || !peerProfileSnap.exists) {
    throw new HttpsError('not-found', 'Conversation participant profile not found.');
  }
  const peerUser = peerUserSnap.data() as UserDocument;
  const peerProfile = peerProfileSnap.data() as PublicProfileDocument;

  if (isMutuallyBlocked(caller.user, peerUser) || conversation.conversationStatus === 'BLOCKED') {
    throw new HttpsError('permission-denied', 'Conversation is blocked.');
  }
  if (peerUser.accountStatus !== 'ACTIVE' || peerProfile.status !== 'APPROVED') {
    throw new HttpsError('failed-precondition', 'Peer account is inactive or unapproved.');
  }

  return { caller, peerUid, peerUser, peerProfile, conversation };
}

export async function openConversationForMemberHandler(callerUid: string, rawInput: unknown) {
  const parsed = openConversationSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }
  const { targetUid } = parsed.data;
  if (targetUid === callerUid) {
    throw new HttpsError('invalid-argument', 'Cannot open a conversation with yourself.');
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

  if (isMutuallyBlocked(caller.user, targetUser)) {
    throw new HttpsError('permission-denied', 'Conversation unavailable due to block restriction.');
  }
  if (targetUser.accountStatus !== 'ACTIVE' || targetProfile.status !== 'APPROVED') {
    throw new HttpsError('failed-precondition', 'Member account is not active or approved.');
  }

  const accepted = await findAcceptedContactForPair(callerUid, targetUid);
  if (!accepted) {
    throw new HttpsError('permission-denied', 'Private chat unlocks only after a contact request is accepted.');
  }

  const conversationId = await ensureConversationForAcceptedContact({
    requestId: accepted.requestId,
    senderUid: accepted.senderUid,
    receiverUid: accepted.receiverUid,
    senderMatrimonyId:
      accepted.senderUid === callerUid ? caller.profile.matrimonyId : targetProfile.matrimonyId,
    receiverMatrimonyId:
      accepted.receiverUid === callerUid ? caller.profile.matrimonyId : targetProfile.matrimonyId,
    senderName: accepted.senderUid === callerUid ? caller.profile.fullName : targetProfile.fullName,
    receiverName: accepted.receiverUid === callerUid ? caller.profile.fullName : targetProfile.fullName,
    senderPhoto: accepted.senderUid === callerUid ? caller.profile.mainPhotoUrl : targetProfile.mainPhotoUrl,
    receiverPhoto: accepted.receiverUid === callerUid ? caller.profile.mainPhotoUrl : targetProfile.mainPhotoUrl,
  });

  return { ok: true, conversationId };
}

export async function sendMessageHandler(callerUid: string, rawInput: unknown) {
  const parsed = sendMessageSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid message payload.');
  }
  const { conversationId, messageType, messageText, attachmentPath, attachmentUrl } = parsed.data;

  const { caller, peerUid, conversation } = await assertActiveConversationAccess(callerUid, conversationId);
  if (conversation.conversationStatus !== 'ACTIVE') {
    throw new HttpsError('failed-precondition', `Cannot send messages because conversation is ${conversation.conversationStatus}.`);
  }

  const accepted = await findAcceptedContactForPair(callerUid, peerUid);
  if (!accepted) {
    throw new HttpsError('permission-denied', 'Accepted contact request is required to send messages.');
  }

  if (messageType === 'IMAGE') {
    const expectedPrefix = `chat-attachments/${conversationId}/${callerUid}/`;
    if (!attachmentPath || !attachmentPath.startsWith(expectedPrefix)) {
      throw new HttpsError('invalid-argument', 'Invalid chat attachment path.');
    }
    const [callerPrivacy, peerPrivacy] = await Promise.all([
      getPrivacySettingsDoc(callerUid),
      getPrivacySettingsDoc(peerUid),
    ]);
    if (!callerPrivacy.allowChatPhotos || !peerPrivacy.allowChatPhotos) {
      throw new HttpsError('permission-denied', 'Chat image sharing is disabled by participant privacy settings.');
    }
  }

  const rateRef = adminDb.collection(COLLECTIONS.RATE_LIMITS).doc(`msg_${callerUid}`);
  const msgRef = adminDb.collection(COLLECTIONS.MESSAGES).doc();
  const convRef = adminDb.collection(COLLECTIONS.CONVERSATIONS).doc(conversationId);
  const nowMs = Date.now();
  const previewText = messageType === 'IMAGE' ? (messageText || 'Photo attachment') : messageText.slice(0, 120);

  await adminDb.runTransaction(async (tx) => {
    const rateSnap = await tx.get(rateRef);
    const recentTimestamps: number[] = rateSnap.exists
      ? ((rateSnap.data()?.timestamps as number[] | undefined) ?? []).filter(
          (ts) => nowMs - ts < MESSAGE_RATE_WINDOW_MS
        )
      : [];
    if (recentTimestamps.length >= MESSAGE_RATE_LIMIT) {
      throw new HttpsError('resource-exhausted', 'Messaging rate limit reached. Please pause briefly before sending more messages.');
    }

    const latestConvSnap = await tx.get(convRef);
    const latestConv = latestConvSnap.data() as ConversationDocument;
    if (latestConv.conversationStatus !== 'ACTIVE') {
      throw new HttpsError('failed-precondition', 'Conversation is no longer active.');
    }

    tx.set(
      rateRef,
      {
        uid: callerUid,
        timestamps: [...recentTimestamps, nowMs],
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(msgRef, {
      messageId: msgRef.id,
      conversationId,
      participantUids: conversation.participantUids,
      senderUid: callerUid,
      recipientUid: peerUid,
      messageType,
      messageText,
      attachmentPath: messageType === 'IMAGE' ? attachmentPath ?? null : null,
      attachmentUrl: messageType === 'IMAGE' ? attachmentUrl ?? null : null,
      deliveryStatus: 'SENT',
      deliveredAt: null,
      readAt: null,
      deletedForUids: [],
      deletedForAll: false,
      deletedAt: null,
      createdAt: FieldValue.serverTimestamp(),
    });

    const nextUnread = {
      ...(latestConv.unreadCounts ?? {}),
      [peerUid]: ((latestConv.unreadCounts?.[peerUid] as number | undefined) ?? 0) + 1,
    };

    tx.update(convRef, {
      lastMessage: previewText,
      lastMessageType: messageType,
      lastMessageSenderUid: callerUid,
      lastMessageAt: FieldValue.serverTimestamp(),
      unreadCounts: nextUnread,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  await dispatchUserNotification({
    uid: peerUid,
    type: 'NEW_MESSAGE',
    category: 'MESSAGE',
    titleEn: `New message from ${caller.profile.matrimonyId ?? caller.profile.fullName}`,
    titleTa: `${caller.profile.matrimonyId ?? caller.profile.fullName} இடமிருந்து புதிய செய்தி`,
    bodyEn: messageType === 'IMAGE' ? 'Shared a photo in your private conversation.' : previewText,
    bodyTa: messageType === 'IMAGE' ? 'தனிப்பட்ட உரையாடலில் புகைப்படம் அனுப்பியுள்ளார்.' : previewText,
    link: `/member/messages/${conversationId}`,
    dedupeKey: `msg_${msgRef.id}`,
  });

  return { ok: true, messageId: msgRef.id, conversationId };
}

export async function markMessageDeliveredHandler(callerUid: string, rawInput: unknown) {
  const parsed = markDeliveredSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid conversationId is required.');
  }
  const { conversationId, messageIds } = parsed.data;
  await assertActiveConversationAccess(callerUid, conversationId);

  const snap = await adminDb
    .collection(COLLECTIONS.MESSAGES)
    .where('conversationId', '==', conversationId)
    .orderBy('createdAt', 'desc')
    .limit(60)
    .get();

  let updated = 0;
  for (const docSnap of snap.docs) {
    const msg = docSnap.data() as MessageDocument;
    if (messageIds && messageIds.length > 0 && !messageIds.includes(msg.messageId)) continue;
    if (msg.recipientUid === callerUid && msg.deliveryStatus === 'SENT') {
      await adminDb.collection(COLLECTIONS.MESSAGES).doc(msg.messageId).update({
        deliveryStatus: 'DELIVERED',
        deliveredAt: FieldValue.serverTimestamp(),
      });
      updated += 1;
    }
  }
  return { ok: true, updatedCount: updated };
}

export async function markMessageReadHandler(callerUid: string, rawInput: unknown) {
  const parsed = conversationIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid conversationId is required.');
  }
  const { conversationId } = parsed.data;
  const { conversation } = await assertActiveConversationAccess(callerUid, conversationId);

  const snap = await adminDb
    .collection(COLLECTIONS.MESSAGES)
    .where('conversationId', '==', conversationId)
    .orderBy('createdAt', 'desc')
    .limit(100)
    .get();

  let updated = 0;
  for (const docSnap of snap.docs) {
    const msg = docSnap.data() as MessageDocument;
    if (msg.recipientUid === callerUid && msg.deliveryStatus !== 'READ') {
      await adminDb.collection(COLLECTIONS.MESSAGES).doc(msg.messageId).update({
        deliveryStatus: 'READ',
        deliveredAt: msg.deliveredAt ?? FieldValue.serverTimestamp(),
        readAt: FieldValue.serverTimestamp(),
      });
      updated += 1;
    }
  }

  await adminDb
    .collection(COLLECTIONS.CONVERSATIONS)
    .doc(conversationId)
    .update({
      unreadCounts: {
        ...(conversation.unreadCounts ?? {}),
        [callerUid]: 0,
      },
      updatedAt: FieldValue.serverTimestamp(),
    });

  return { ok: true, updatedCount: updated };
}

export async function deleteMessageHandler(callerUid: string, rawInput: unknown) {
  const parsed = deleteMessageSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid messageId is required.');
  }
  const { messageId, mode } = parsed.data;
  const msgRef = adminDb.collection(COLLECTIONS.MESSAGES).doc(messageId);
  const msgSnap = await msgRef.get();
  if (!msgSnap.exists) {
    throw new HttpsError('not-found', 'Message not found.');
  }
  const msg = msgSnap.data() as MessageDocument;
  if (!msg.participantUids.includes(callerUid)) {
    throw new HttpsError('permission-denied', 'You cannot delete messages outside your conversations.');
  }

  if (mode === 'FOR_EVERYONE') {
    if (msg.senderUid !== callerUid) {
      throw new HttpsError('permission-denied', 'Only the sender can delete a message for everyone.');
    }
    await msgRef.update({
      deletedForAll: true,
      deletedAt: FieldValue.serverTimestamp(),
      messageText: '',
      attachmentPath: null,
      attachmentUrl: null,
    });
  } else {
    const nextDeletedFor = Array.from(new Set([...(msg.deletedForUids ?? []), callerUid]));
    await msgRef.update({
      deletedForUids: nextDeletedFor,
    });
  }

  return { ok: true, messageId, mode };
}

export async function endConversationHandler(callerUid: string, rawInput: unknown) {
  const parsed = endConversationSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid conversationId is required.');
  }
  const { conversationId, reason } = parsed.data;
  const { caller, peerUid, conversation } = await assertActiveConversationAccess(callerUid, conversationId);

  if (conversation.conversationStatus === 'ENDED') {
    return { ok: true, conversationId, status: 'ENDED' as const };
  }

  await adminDb.collection(COLLECTIONS.CONVERSATIONS).doc(conversationId).update({
    conversationStatus: 'ENDED',
    endedBy: callerUid,
    endedAt: FieldValue.serverTimestamp(),
    lastMessage: 'This conversation was ended by a participant.',
    lastMessageType: 'SYSTEM',
    updatedAt: FieldValue.serverTimestamp(),
  });

  // Automatically revoke WhatsApp mutual consent when conversation ends
  for (const memberUid of [callerUid, peerUid]) {
    const consentRef = adminDb
      .collection(COLLECTIONS.WHATSAPP_CONSENTS)
      .doc(buildWhatsAppConsentId(conversationId, memberUid));
    const snap = await consentRef.get();
    if (snap.exists) {
      await consentRef.update({
        consentStatus: 'REVOKED',
        revokedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  }

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: caller.user.role,
    action: 'CONVERSATION_ENDED',
    targetCollection: COLLECTIONS.CONVERSATIONS,
    targetId: conversationId,
    metadata: { reason: reason ?? null },
  });

  return { ok: true, conversationId, status: 'ENDED' as const };
}

async function getConsentSummaryForPair(conversationId: string, callerUid: string, peerUid: string) {
  const [callerConsentSnap, peerConsentSnap, callerPrivacy, peerPrivacy] = await Promise.all([
    adminDb.collection(COLLECTIONS.WHATSAPP_CONSENTS).doc(buildWhatsAppConsentId(conversationId, callerUid)).get(),
    adminDb.collection(COLLECTIONS.WHATSAPP_CONSENTS).doc(buildWhatsAppConsentId(conversationId, peerUid)).get(),
    getPrivacySettingsDoc(callerUid),
    getPrivacySettingsDoc(peerUid),
  ]);

  const callerConsent = callerConsentSnap.exists
    ? (callerConsentSnap.data() as WhatsAppConsentDocument)
    : null;
  const peerConsent = peerConsentSnap.exists
    ? (peerConsentSnap.data() as WhatsAppConsentDocument)
    : null;

  const callerStatus = callerConsent?.consentStatus ?? 'NONE';
  const peerStatus = peerConsent?.consentStatus ?? 'NONE';
  const mutualGranted =
    callerStatus === 'GRANTED' &&
    peerStatus === 'GRANTED' &&
    callerPrivacy.allowWhatsApp &&
    peerPrivacy.allowWhatsApp;

  return {
    callerStatus,
    peerStatus,
    mutualGranted,
    callerAllowsWhatsApp: callerPrivacy.allowWhatsApp,
    peerAllowsWhatsApp: peerPrivacy.allowWhatsApp,
    requestedByUid: peerConsent?.requestedByUid ?? callerConsent?.requestedByUid ?? null,
  };
}

export async function getConversationsHandler(callerUid: string) {
  const caller = await assertApprovedActiveMember(callerUid);

  const snap = await adminDb
    .collection(COLLECTIONS.CONVERSATIONS)
    .where('participantUids', 'array-contains', callerUid)
    .limit(100)
    .get();

  const items: Array<{
    conversation: ConversationDocument;
    peerProfile: {
      uid: string;
      matrimonyId: string | null;
      fullName: string;
      mainPhotoUrl: string | null;
      currentCity: string;
    };
    presence: {
      online: boolean;
      lastSeenAt: string | null;
    };
    whatsapp: Awaited<ReturnType<typeof getConsentSummaryForPair>>;
  }> = [];

  for (const d of snap.docs) {
    const conv = d.data() as ConversationDocument;
    const peerUid = conv.participantUids.find((u) => u !== callerUid) ?? '';
    if (!peerUid) continue;

    const [peerUserSnap, peerProfileSnap, peerPresenceSnap, peerPrivacy, whatsapp] = await Promise.all([
      adminDb.collection(COLLECTIONS.USERS).doc(peerUid).get(),
      adminDb.collection(COLLECTIONS.PROFILES).doc(peerUid).get(),
      adminDb.collection(COLLECTIONS.PRESENCE).doc(peerUid).get(),
      getPrivacySettingsDoc(peerUid),
      getConsentSummaryForPair(conv.conversationId, callerUid, peerUid),
    ]);

    if (!peerUserSnap.exists || !peerProfileSnap.exists) continue;
    const peerUser = peerUserSnap.data() as UserDocument;
    const peerProfile = peerProfileSnap.data() as PublicProfileDocument;

    if (isMutuallyBlocked(caller.user, peerUser)) continue;

    const presenceData = peerPresenceSnap.exists
      ? (peerPresenceSnap.data() as MemberPresenceDocument)
      : null;

    items.push({
      conversation: conv,
      peerProfile: {
        uid: peerUid,
        matrimonyId: peerProfile.matrimonyId,
        fullName: peerProfile.fullName,
        mainPhotoUrl: peerProfile.mainPhotoUrl,
        currentCity: peerProfile.currentCity,
      },
      presence: {
        online: peerPrivacy.showOnlineStatus && Boolean(presenceData?.online),
        lastSeenAt:
          peerPrivacy.showLastSeen && presenceData?.lastSeenAt
            ? String(presenceData.lastSeenAt)
            : null,
      },
      whatsapp,
    });
  }

  return { items };
}

export async function getConversationMessagesHandler(callerUid: string, rawInput: unknown) {
  const parsed = getMessagesSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid conversationId is required.');
  }
  const { conversationId, limit } = parsed.data;
  await assertActiveConversationAccess(callerUid, conversationId);

  const snap = await adminDb
    .collection(COLLECTIONS.MESSAGES)
    .where('conversationId', '==', conversationId)
    .orderBy('createdAt', 'desc')
    .limit(limit)
    .get();

  const items = snap.docs
    .map((d) => d.data() as MessageDocument)
    .filter((m) => !m.deletedForUids?.includes(callerUid))
    .reverse();

  return { items };
}

export async function getPrivacySettingsHandler(callerUid: string) {
  await assertApprovedActiveMember(callerUid).catch(async () => {
    const userSnap = await adminDb.collection(COLLECTIONS.USERS).doc(callerUid).get();
    if (!userSnap.exists) throw new HttpsError('unauthenticated', 'Account not initialized.');
  });
  const settings = await getPrivacySettingsDoc(callerUid);
  return { settings };
}

export async function updatePrivacySettingsHandler(callerUid: string, rawInput: unknown) {
  const parsed = updatePrivacySettingsSchema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid privacy settings.');
  }

  const userSnap = await adminDb.collection(COLLECTIONS.USERS).doc(callerUid).get();
  if (!userSnap.exists || (userSnap.data() as UserDocument).accountStatus !== 'ACTIVE') {
    throw new HttpsError('permission-denied', 'Active account required to update privacy settings.');
  }

  const current = await getPrivacySettingsDoc(callerUid);
  const next: PrivacySettingsDocument = {
    ...current,
    ...parsed.data,
    uid: callerUid,
    updatedAt: new Date().toISOString(),
  };

  await adminDb
    .collection(COLLECTIONS.PRIVACY_SETTINGS)
    .doc(callerUid)
    .set(
      {
        ...next,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

  // Sync WhatsApp / phone share compatibility flags on profilePrivate if profilePrivate doc exists
  const privateRef = adminDb.collection(COLLECTIONS.PROFILE_PRIVATE).doc(callerUid);
  const privateSnap = await privateRef.get();
  if (privateSnap.exists) {
    await privateRef.update({
      allowWhatsAppOnAccept: next.allowWhatsApp,
      contactVisibility: next.allowPhoneShare ? 'ACCEPTED_ONLY' : 'HIDDEN',
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: (userSnap.data() as UserDocument).role,
    action: 'PRIVACY_SETTINGS_UPDATED',
    targetCollection: COLLECTIONS.PRIVACY_SETTINGS,
    targetId: callerUid,
    metadata: parsed.data,
  });

  return { ok: true, settings: next };
}

export async function updatePresenceStatusHandler(callerUid: string, rawInput: unknown) {
  const parsed = presenceUpdateSchema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Boolean online status is required.');
  }
  const userSnap = await adminDb.collection(COLLECTIONS.USERS).doc(callerUid).get();
  if (!userSnap.exists || (userSnap.data() as UserDocument).accountStatus !== 'ACTIVE') {
    return { ok: false };
  }

  await adminDb
    .collection(COLLECTIONS.PRESENCE)
    .doc(callerUid)
    .set(
      {
        uid: callerUid,
        online: parsed.data.online,
        lastSeenAt: new Date().toISOString(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  return { ok: true, online: parsed.data.online };
}

export async function requestWhatsAppConsentHandler(callerUid: string, rawInput: unknown) {
  const parsed = conversationIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid conversationId is required.');
  }
  const { conversationId } = parsed.data;
  const { caller, peerUid, conversation } = await assertActiveConversationAccess(callerUid, conversationId);
  if (conversation.conversationStatus !== 'ACTIVE') {
    throw new HttpsError('failed-precondition', 'Conversation must be active to request WhatsApp consent.');
  }

  const [callerPrivacy, peerPrivacy] = await Promise.all([
    getPrivacySettingsDoc(callerUid),
    getPrivacySettingsDoc(peerUid),
  ]);
  if (!callerPrivacy.allowWhatsApp) {
    throw new HttpsError('failed-precondition', 'Enable "Allow WhatsApp Sharing" in your privacy settings first.');
  }
  if (!peerPrivacy.allowWhatsApp) {
    throw new HttpsError('permission-denied', 'The other member has disabled WhatsApp sharing in their privacy settings.');
  }

  const callerConsentRef = adminDb
    .collection(COLLECTIONS.WHATSAPP_CONSENTS)
    .doc(buildWhatsAppConsentId(conversationId, callerUid));
  const peerConsentRef = adminDb
    .collection(COLLECTIONS.WHATSAPP_CONSENTS)
    .doc(buildWhatsAppConsentId(conversationId, peerUid));

  const peerConsentSnap = await peerConsentRef.get();
  const existingPeerStatus = peerConsentSnap.exists
    ? (peerConsentSnap.data() as WhatsAppConsentDocument).consentStatus
    : 'NONE';

  await callerConsentRef.set(
    {
      consentId: callerConsentRef.id,
      conversationId,
      memberUid: callerUid,
      peerUid,
      requestedByUid: callerUid,
      consentStatus: 'GRANTED',
      consentedAt: FieldValue.serverTimestamp(),
      revokedAt: null,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  if (existingPeerStatus !== 'GRANTED') {
    await peerConsentRef.set(
      {
        consentId: peerConsentRef.id,
        conversationId,
        memberUid: peerUid,
        peerUid: callerUid,
        requestedByUid: callerUid,
        consentStatus: 'PENDING',
        consentedAt: null,
        revokedAt: null,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    await dispatchUserNotification({
      uid: peerUid,
      type: 'WHATSAPP_CONSENT_REQUEST',
      category: 'CONTACT',
      titleEn: `WhatsApp Consent Request from ${caller.profile.matrimonyId ?? caller.profile.fullName}`,
      titleTa: `${caller.profile.matrimonyId ?? caller.profile.fullName} வாட்ஸ்அப் அனுமதி கோரியுள்ளார்`,
      bodyEn: 'Review and approve or decline moving this approved conversation to WhatsApp.',
      bodyTa: 'அங்கீகரிக்கப்பட்ட உரையாடலை வாட்ஸ்அப்பிற்கு மாற்ற ஒப்புதல் அளிக்கவும் அல்லது நிராகரிக்கவும்.',
      link: `/member/messages/${conversationId}`,
      dedupeKey: `wa_req_${conversationId}_${callerUid}`,
    });
  }

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: caller.user.role,
    action: 'WHATSAPP_CONSENT_REQUESTED',
    targetCollection: COLLECTIONS.WHATSAPP_CONSENTS,
    targetId: conversationId,
    metadata: { peerUid },
  });

  return {
    ok: true,
    summary: await getConsentSummaryForPair(conversationId, callerUid, peerUid),
  };
}

export async function respondWhatsAppConsentHandler(callerUid: string, rawInput: unknown) {
  const parsed = whatsappRespondSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid conversationId and action (ACCEPT | REJECT) are required.');
  }
  const { conversationId, action } = parsed.data;
  const { caller, peerUid, conversation } = await assertActiveConversationAccess(callerUid, conversationId);
  if (conversation.conversationStatus !== 'ACTIVE') {
    throw new HttpsError('failed-precondition', 'Conversation must be active.');
  }

  const callerConsentRef = adminDb
    .collection(COLLECTIONS.WHATSAPP_CONSENTS)
    .doc(buildWhatsAppConsentId(conversationId, callerUid));
  const nextStatus = action === 'ACCEPT' ? 'GRANTED' : 'REJECTED';

  await callerConsentRef.set(
    {
      consentId: callerConsentRef.id,
      conversationId,
      memberUid: callerUid,
      peerUid,
      requestedByUid: peerUid,
      consentStatus: nextStatus,
      consentedAt: action === 'ACCEPT' ? FieldValue.serverTimestamp() : null,
      revokedAt: null,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  const summary = await getConsentSummaryForPair(conversationId, callerUid, peerUid);
  if (summary.mutualGranted) {
    await dispatchUserNotification({
      uid: peerUid,
      type: 'WHATSAPP_CONSENT_ACCEPTED',
      category: 'CONTACT',
      titleEn: `${caller.profile.matrimonyId ?? caller.profile.fullName} Accepted WhatsApp Sharing`,
      titleTa: `${caller.profile.matrimonyId ?? caller.profile.fullName} வாட்ஸ்அப் பகிர்வை ஏற்றுக்கொண்டார்`,
      bodyEn: 'Mutual WhatsApp consent is now active. You may use "Continue on WhatsApp" inside the chat.',
      bodyTa: 'இருதரப்பு வாட்ஸ்அப் ஒப்புதல் செயலில் உள்ளது.',
      link: `/member/messages/${conversationId}`,
      dedupeKey: `wa_acc_${conversationId}_${callerUid}`,
    });
  }

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: caller.user.role,
    action: action === 'ACCEPT' ? 'WHATSAPP_CONSENT_ACCEPTED' : 'WHATSAPP_CONSENT_REJECTED',
    targetCollection: COLLECTIONS.WHATSAPP_CONSENTS,
    targetId: conversationId,
    metadata: { peerUid },
  });

  return { ok: true, summary };
}

export async function revokeWhatsAppConsentHandler(callerUid: string, rawInput: unknown) {
  const parsed = conversationIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid conversationId is required.');
  }
  const { conversationId } = parsed.data;
  const { caller, peerUid } = await assertActiveConversationAccess(callerUid, conversationId);

  const consentRef = adminDb
    .collection(COLLECTIONS.WHATSAPP_CONSENTS)
    .doc(buildWhatsAppConsentId(conversationId, callerUid));
  await consentRef.set(
    {
      consentId: consentRef.id,
      conversationId,
      memberUid: callerUid,
      peerUid,
      requestedByUid: callerUid,
      consentStatus: 'REVOKED',
      revokedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: caller.user.role,
    action: 'WHATSAPP_CONSENT_REVOKED',
    targetCollection: COLLECTIONS.WHATSAPP_CONSENTS,
    targetId: conversationId,
    metadata: { peerUid },
  });

  return {
    ok: true,
    summary: await getConsentSummaryForPair(conversationId, callerUid, peerUid),
  };
}

export async function getAuthorizedWhatsAppChannelHandler(callerUid: string, rawInput: unknown) {
  const parsed = conversationIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid conversationId is required.');
  }
  const { conversationId } = parsed.data;
  const { caller, peerUid, peerProfile, conversation } = await assertActiveConversationAccess(
    callerUid,
    conversationId
  );

  if (conversation.conversationStatus !== 'ACTIVE') {
    return {
      allowed: false,
      reason: 'CONVERSATION_NOT_ACTIVE',
      whatsappLink: null,
      summary: await getConsentSummaryForPair(conversationId, callerUid, peerUid),
    };
  }

  const accepted = await findAcceptedContactForPair(callerUid, peerUid);
  if (!accepted) {
    return {
      allowed: false,
      reason: 'CONTACT_NOT_ACCEPTED',
      whatsappLink: null,
      summary: await getConsentSummaryForPair(conversationId, callerUid, peerUid),
    };
  }

  const summary = await getConsentSummaryForPair(conversationId, callerUid, peerUid);
  if (!summary.mutualGranted) {
    return {
      allowed: false,
      reason: 'MUTUAL_CONSENT_REQUIRED',
      whatsappLink: null,
      summary,
    };
  }

  const peerPrivateSnap = await adminDb.collection(COLLECTIONS.PROFILE_PRIVATE).doc(peerUid).get();
  if (!peerPrivateSnap.exists) {
    throw new HttpsError('not-found', 'Peer contact configuration is missing.');
  }
  const peerPrivate = peerPrivateSnap.data() as ProfilePrivateDocument;
  if (peerPrivate.contactVisibility === 'HIDDEN' || !peerPrivate.allowWhatsAppOnAccept) {
    return {
      allowed: false,
      reason: 'PEER_WHATSAPP_DISABLED',
      whatsappLink: null,
      summary,
    };
  }

  const whatsappLink = buildClickToWhatsAppUrl(
    peerPrivate.whatsappNumber || peerPrivate.mobileNumber,
    `Vanakkam! Connecting via Thirumana Sangamam regarding profile ${peerProfile.matrimonyId ?? ''}.`
  );
  if (!whatsappLink) {
    return {
      allowed: false,
      reason: 'PEER_WHATSAPP_NUMBER_UNAVAILABLE',
      whatsappLink: null,
      summary,
    };
  }

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: caller.user.role,
    action: 'WHATSAPP_CHANNEL_OPENED',
    targetCollection: COLLECTIONS.WHATSAPP_CONSENTS,
    targetId: conversationId,
    metadata: { peerUid },
  });

  return {
    allowed: true,
    reason: null,
    whatsappLink,
    summary,
  };
}
