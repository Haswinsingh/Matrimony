import { Types } from 'mongoose';
import { AppError } from '../middleware/errorHandler';
import {
  Notification,
  NotificationCategory,
  NotificationPreference,
  NotificationType,
  User,
} from '../models';
import { EmailTemplateKey, EmailTransport, sendEmailWithRetry } from './email.service';
import { SmsTransport, sendSmsWithRetry } from './sms.service';

export interface DispatchNotificationInput {
  userId: string;
  type: NotificationType;
  category: NotificationCategory;
  title: string;
  message: string;
  relatedUserId?: string;
  dedupeKey?: string;
  emailTemplate?: EmailTemplateKey;
  smsMessage?: string;
  isSecurityMandatory?: boolean;
  emailTransport?: EmailTransport;
  smsTransport?: SmsTransport;
}

export async function getNotificationPreferences(userId: string) {
  let prefs = await NotificationPreference.findOne({ userId });
  if (!prefs) {
    prefs = await NotificationPreference.create({ userId: new Types.ObjectId(userId) });
  }
  return {
    emailEnabled: prefs.emailEnabled,
    smsEnabled: prefs.smsEnabled,
    inAppEnabled: prefs.inAppEnabled,
    matchNotifications: prefs.matchNotifications,
    interestNotifications: prefs.interestNotifications,
    membershipNotifications: prefs.membershipNotifications,
    marketingNotifications: prefs.marketingNotifications,
    securityAlertsEnabled: true,
  };
}

export async function updateNotificationPreferences(
  userId: string,
  updates: {
    emailEnabled?: boolean;
    smsEnabled?: boolean;
    inAppEnabled?: boolean;
    matchNotifications?: boolean;
    interestNotifications?: boolean;
    membershipNotifications?: boolean;
    marketingNotifications?: boolean;
  },
) {
  let prefs = await NotificationPreference.findOne({ userId });
  if (!prefs) {
    prefs = new NotificationPreference({ userId: new Types.ObjectId(userId) });
  }
  if (updates.emailEnabled !== undefined) prefs.emailEnabled = updates.emailEnabled;
  if (updates.smsEnabled !== undefined) prefs.smsEnabled = updates.smsEnabled;
  if (updates.inAppEnabled !== undefined) prefs.inAppEnabled = updates.inAppEnabled;
  if (updates.matchNotifications !== undefined)
    prefs.matchNotifications = updates.matchNotifications;
  if (updates.interestNotifications !== undefined)
    prefs.interestNotifications = updates.interestNotifications;
  if (updates.membershipNotifications !== undefined)
    prefs.membershipNotifications = updates.membershipNotifications;
  if (updates.marketingNotifications !== undefined)
    prefs.marketingNotifications = updates.marketingNotifications;
  await prefs.save();

  return getNotificationPreferences(userId);
}

export async function dispatchNotification(input: DispatchNotificationInput) {
  if (input.dedupeKey) {
    const existing = await Notification.findOne({
      userId: input.userId,
      dedupeKey: input.dedupeKey,
    }).lean();
    if (existing) {
      return { deduplicated: true, notification: existing };
    }
  }

  const [prefs, user] = await Promise.all([
    getNotificationPreferences(input.userId),
    User.findById(input.userId).lean(),
  ]);

  const categoryAllowed =
    input.isSecurityMandatory ||
    (input.category === 'MATCH' && prefs.matchNotifications) ||
    (input.category === 'INTEREST' && prefs.interestNotifications) ||
    (input.category === 'MEMBERSHIP' && prefs.membershipNotifications) ||
    input.category === 'ACCOUNT' ||
    input.category === 'ADMIN';

  let emailStatus: 'SENT' | 'FAILED' | 'SKIPPED' = 'SKIPPED';
  let smsStatus: 'SENT' | 'FAILED' | 'SKIPPED' = 'SKIPPED';

  if (user && categoryAllowed && (prefs.emailEnabled || input.isSecurityMandatory) && input.emailTemplate) {
    const emailRes = await sendEmailWithRetry(
      user.email,
      input.emailTemplate,
      { name: user.fullName, title: input.title, body: input.message },
      input.emailTransport,
    );
    emailStatus = emailRes.status;
  }

  if (user && categoryAllowed && (prefs.smsEnabled || input.isSecurityMandatory) && input.smsMessage) {
    const smsRes = await sendSmsWithRetry(user.mobile, input.smsMessage, input.smsTransport);
    smsStatus = smsRes.status;
  }

  if (!prefs.inAppEnabled && !input.isSecurityMandatory) {
    return { deduplicated: false, notification: null, emailStatus, smsStatus };
  }

  const notification = await Notification.create({
    userId: new Types.ObjectId(input.userId),
    type: input.type,
    category: input.category,
    title: input.title,
    message: input.message,
    relatedUserId: input.relatedUserId ? new Types.ObjectId(input.relatedUserId) : undefined,
    dedupeKey: input.dedupeKey,
    deliveryStatus: {
      email: emailStatus,
      sms: smsStatus,
    },
  });

  return { deduplicated: false, notification, emailStatus, smsStatus };
}

export async function listUserNotifications(
  userId: string,
  filters: { unreadOnly?: boolean; category?: string; page?: number; limit?: number },
) {
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(50, Math.max(1, filters.limit ?? 15));
  const skip = (page - 1) * limit;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const query: Record<string, any> = { userId };
  if (filters.unreadOnly) query.isRead = false;
  if (filters.category) query.category = filters.category;

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(query),
    Notification.countDocuments({ userId, isRead: false }),
  ]);

  return {
    items: items.map((n) => ({
      id: String(n._id),
      type: n.type,
      category: n.category,
      title: n.title,
      message: n.message,
      isRead: n.isRead,
      deliveryStatus: n.deliveryStatus,
      createdAt: n.createdAt,
    })),
    meta: {
      page,
      limit,
      total,
      unreadCount,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  return Notification.countDocuments({ userId, isRead: false });
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { $set: { isRead: true } },
    { new: true },
  );
  if (!updated) throw new AppError('Notification not found', 404);
  return updated;
}

export async function markAllNotificationsRead(userId: string) {
  await Notification.updateMany({ userId, isRead: false }, { $set: { isRead: true } });
}

export async function deleteUserNotification(userId: string, notificationId: string) {
  const deleted = await Notification.findOneAndDelete({ _id: notificationId, userId });
  if (!deleted) throw new AppError('Notification not found', 404);
}
