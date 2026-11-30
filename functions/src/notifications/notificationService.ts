import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { adminDb, adminMessaging, FieldValue } from '../config/firebase';
import { COLLECTIONS } from '../config/constants';
import { writeAuditLog } from '../utils/audit';
import type {
  NotificationDocument,
  NotificationPreferencesDocument,
  NotificationType,
  UserDocument,
} from '../types/domain';

export const getNotificationsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const notificationIdSchema = z.object({
  notificationId: z.string().trim().min(2).max(128),
});

export const updateNotificationPreferencesSchema = z.object({
  inAppEnabled: z.boolean().optional(),
  pushEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  whatsappEnabled: z.boolean().optional(),
  eventAnnouncements: z.boolean().optional(),
  messageAlerts: z.boolean().optional(),
  contactAlerts: z.boolean().optional(),
  paymentAlerts: z.boolean().optional(),
});

export const registerFcmTokenSchema = z.object({
  token: z.string().trim().min(20).max(512),
});

export function defaultNotificationPreferences(uid: string): NotificationPreferencesDocument {
  return {
    uid,
    inAppEnabled: true,
    pushEnabled: true,
    emailEnabled: false,
    whatsappEnabled: false,
    eventAnnouncements: true,
    messageAlerts: true,
    contactAlerts: true,
    paymentAlerts: true,
    updatedAt: new Date().toISOString(),
  };
}

export interface CreateServerNotificationInput {
  uid: string;
  type: NotificationType;
  titleEn: string;
  titleTa: string;
  bodyEn: string;
  bodyTa: string;
  link?: string | null;
  dedupeKey?: string | null;
  category?: 'EVENT' | 'MESSAGE' | 'CONTACT' | 'PAYMENT' | 'SYSTEM';
  respectPreferences?: boolean;
}

/**
 * Server-only notification creator. Supports optional `dedupeKey` to prevent duplicate alerts.
 * Never store private contact details (phone/email/address) inside notification payloads.
 */
export async function createServerNotification(input: CreateServerNotificationInput): Promise<string | null> {
  if (input.dedupeKey) {
    const existingSnap = await adminDb
      .collection(COLLECTIONS.NOTIFICATIONS)
      .where('uid', '==', input.uid)
      .where('dedupeKey', '==', input.dedupeKey)
      .limit(1)
      .get();
    if (!existingSnap.empty) {
      return null;
    }
  }

  const ref = adminDb.collection(COLLECTIONS.NOTIFICATIONS).doc();
  await ref.set({
    notificationId: ref.id,
    uid: input.uid,
    type: input.type,
    titleEn: input.titleEn,
    titleTa: input.titleTa,
    bodyEn: input.bodyEn,
    bodyTa: input.bodyTa,
    link: input.link ?? null,
    dedupeKey: input.dedupeKey ?? null,
    read: false,
    readAt: null,
    deleted: false,
    deletedAt: null,
    createdAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

export async function sendPushNotificationToUser(params: {
  uid: string;
  title: string;
  body: string;
  link?: string | null;
  data?: Record<string, string>;
}): Promise<{ attempted: boolean; successCount: number }> {
  try {
    const userSnap = await adminDb.collection(COLLECTIONS.USERS).doc(params.uid).get();
    if (!userSnap.exists) return { attempted: false, successCount: 0 };
    const user = userSnap.data() as UserDocument;
    if (user.accountStatus !== 'ACTIVE') return { attempted: false, successCount: 0 };
    const tokens = Array.isArray(user.fcmTokens)
      ? user.fcmTokens.filter((t) => typeof t === 'string' && t.length > 0)
      : [];
    if (tokens.length === 0) return { attempted: false, successCount: 0 };

    const result = await adminMessaging.sendEachForMulticast({
      tokens: tokens.slice(0, 10),
      notification: {
        title: params.title,
        body: params.body,
      },
      data: {
        link: params.link ?? '/member/notifications',
        ...(params.data ?? {}),
      },
    });

    const invalidTokens: string[] = [];
    result.responses.forEach((resp, idx) => {
      const code = resp.error?.code;
      if (
        !resp.success &&
        (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token')
      ) {
        invalidTokens.push(tokens[idx]);
      }
    });
    if (invalidTokens.length > 0) {
      await adminDb.collection(COLLECTIONS.USERS).doc(params.uid).update({
        fcmTokens: tokens.filter((t) => !invalidTokens.includes(t)),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    return { attempted: true, successCount: result.successCount };
  } catch {
    return { attempted: false, successCount: 0 };
  }
}

export async function dispatchUserNotification(input: CreateServerNotificationInput): Promise<string | null> {
  const prefs = await getNotificationPreferencesHandler(input.uid);

  const category = input.category ?? 'SYSTEM';
  if (input.respectPreferences !== false) {
    if (category === 'EVENT' && !prefs.eventAnnouncements) return null;
    if (category === 'MESSAGE' && !prefs.messageAlerts) return null;
    if (category === 'CONTACT' && !prefs.contactAlerts) return null;
    if (category === 'PAYMENT' && !prefs.paymentAlerts) return null;
  }

  let notificationId: string | null = null;
  if (prefs.inAppEnabled) {
    notificationId = await createServerNotification(input);
  }

  if (prefs.pushEnabled) {
    await sendPushNotificationToUser({
      uid: input.uid,
      title: input.titleEn,
      body: input.bodyEn,
      link: input.link,
      data: { type: input.type },
    });
  }

  return notificationId;
}

export async function getNotificationsHandler(callerUid: string, rawInput: unknown) {
  const parsed = getNotificationsSchema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid pagination parameters.');
  }
  const { limit, offset } = parsed.data;

  const snap = await adminDb
    .collection(COLLECTIONS.NOTIFICATIONS)
    .where('uid', '==', callerUid)
    .orderBy('createdAt', 'desc')
    .limit(100)
    .get();

  const visible = snap.docs
    .map((d) => d.data() as NotificationDocument)
    .filter((n) => n.deleted !== true);

  return {
    items: visible.slice(offset, offset + limit),
    totalCount: visible.length,
    unreadCount: visible.filter((n) => !n.read).length,
  };
}

export async function markNotificationReadHandler(callerUid: string, rawInput: unknown) {
  const parsed = notificationIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid notificationId is required.');
  }
  const ref = adminDb.collection(COLLECTIONS.NOTIFICATIONS).doc(parsed.data.notificationId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Notification not found.');
  }
  const notif = snap.data() as NotificationDocument;
  if (notif.uid !== callerUid) {
    throw new HttpsError('permission-denied', 'Cannot modify another member’s notification.');
  }

  await ref.update({
    read: true,
    readAt: FieldValue.serverTimestamp(),
  });

  return { ok: true, notificationId: notif.notificationId };
}

export async function markAllNotificationsReadHandler(callerUid: string) {
  const snap = await adminDb
    .collection(COLLECTIONS.NOTIFICATIONS)
    .where('uid', '==', callerUid)
    .limit(100)
    .get();

  let updated = 0;
  for (const docSnap of snap.docs) {
    const n = docSnap.data() as NotificationDocument;
    if (n.deleted !== true && !n.read) {
      await adminDb.collection(COLLECTIONS.NOTIFICATIONS).doc(n.notificationId).update({
        read: true,
        readAt: FieldValue.serverTimestamp(),
      });
      updated += 1;
    }
  }
  return { ok: true, updatedCount: updated };
}

export async function deleteNotificationHandler(callerUid: string, rawInput: unknown) {
  const parsed = notificationIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid notificationId is required.');
  }
  const ref = adminDb.collection(COLLECTIONS.NOTIFICATIONS).doc(parsed.data.notificationId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Notification not found.');
  }
  const notif = snap.data() as NotificationDocument;
  if (notif.uid !== callerUid) {
    throw new HttpsError('permission-denied', 'Cannot delete another member’s notification.');
  }

  await ref.update({
    deleted: true,
    deletedAt: FieldValue.serverTimestamp(),
  });

  return { ok: true, notificationId: notif.notificationId };
}

export async function getUnreadNotificationCountHandler(callerUid: string) {
  const snap = await adminDb
    .collection(COLLECTIONS.NOTIFICATIONS)
    .where('uid', '==', callerUid)
    .limit(100)
    .get();

  const unreadCount = snap.docs
    .map((d) => d.data() as NotificationDocument)
    .filter((n) => n.deleted !== true && !n.read).length;

  return { unreadCount };
}

export async function getNotificationPreferencesHandler(
  callerUid: string
): Promise<NotificationPreferencesDocument> {
  const snap = await adminDb.collection(COLLECTIONS.NOTIFICATION_PREFERENCES).doc(callerUid).get();
  if (!snap.exists) {
    return defaultNotificationPreferences(callerUid);
  }
  return {
    ...defaultNotificationPreferences(callerUid),
    ...(snap.data() as Partial<NotificationPreferencesDocument>),
    uid: callerUid,
  };
}

export async function updateNotificationPreferencesHandler(callerUid: string, rawInput: unknown) {
  const parsed = updateNotificationPreferencesSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid notification preferences.');
  }
  const current = await getNotificationPreferencesHandler(callerUid);
  const next = {
    ...current,
    ...parsed.data,
    uid: callerUid,
    updatedAt: FieldValue.serverTimestamp(),
  };

  await adminDb.collection(COLLECTIONS.NOTIFICATION_PREFERENCES).doc(callerUid).set(next, { merge: true });

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: 'BRIDE',
    action: 'NOTIFICATION_PREFERENCES_UPDATED',
    targetCollection: COLLECTIONS.NOTIFICATION_PREFERENCES,
    targetId: callerUid,
    metadata: parsed.data,
  }).catch(() => {});

  return {
    ok: true,
    preferences: {
      ...current,
      ...parsed.data,
      uid: callerUid,
      updatedAt: new Date().toISOString(),
    },
  };
}

export async function registerFcmTokenHandler(callerUid: string, rawInput: unknown) {
  const parsed = registerFcmTokenSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid FCM device token is required.');
  }
  const userRef = adminDb.collection(COLLECTIONS.USERS).doc(callerUid);
  const userSnap = await userRef.get();
  if (!userSnap.exists) {
    throw new HttpsError('failed-precondition', 'User account not found.');
  }
  const existing = ((userSnap.data() as UserDocument).fcmTokens ?? []).filter((t) => t !== parsed.data.token);
  const updatedTokens = [parsed.data.token, ...existing].slice(0, 10);
  await userRef.update({
    fcmTokens: updatedTokens,
    updatedAt: FieldValue.serverTimestamp(),
  });
  return { ok: true, tokenCount: updatedTokens.length };
}

const supportInquirySchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(100),
  email: z.string().trim().email('Valid email address is required'),
  subject: z.string().trim().min(4, 'Subject is required').max(160),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2000),
});

export async function submitSupportInquiryHandler(callerUid: string | null, rawInput: unknown) {
  const parsed = supportInquirySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid inquiry.');
  }
  const ref = adminDb.collection('supportInquiries').doc();
  await ref.set({
    inquiryId: ref.id,
    uid: callerUid,
    name: parsed.data.name,
    email: parsed.data.email,
    subject: parsed.data.subject,
    message: parsed.data.message,
    status: 'OPEN',
    createdAt: FieldValue.serverTimestamp(),
  });
  return { ok: true, inquiryId: ref.id };
}
