import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { adminDb, FieldValue } from '../config/firebase';
import { COLLECTIONS } from '../config/constants';
import type { NotificationDocument, NotificationType } from '../types/domain';

export const getNotificationsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const notificationIdSchema = z.object({
  notificationId: z.string().trim().min(2).max(128),
});

export interface CreateServerNotificationInput {
  uid: string;
  type: NotificationType;
  titleEn: string;
  titleTa: string;
  bodyEn: string;
  bodyTa: string;
  link?: string | null;
  dedupeKey?: string | null;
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
