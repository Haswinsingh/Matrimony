import { NextFunction, Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/errorHandler';
import {
  deleteUserNotification,
  getNotificationPreferences,
  getUnreadNotificationCount,
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
} from '../services/notification.service';
import {
  deleteMediaAsset,
  getAuthorizedMediaAccessUrl,
  listUserMediaAssets,
  uploadMediaAsset,
} from '../services/upload.service';
import { sendSuccess } from '../utils/apiResponse';

export const updateNotificationPrefsSchema = z
  .object({
    emailEnabled: z.boolean().optional(),
    smsEnabled: z.boolean().optional(),
    inAppEnabled: z.boolean().optional(),
    matchNotifications: z.boolean().optional(),
    interestNotifications: z.boolean().optional(),
    membershipNotifications: z.boolean().optional(),
    marketingNotifications: z.boolean().optional(),
  })
  .strict();

export async function listNotificationsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const result = await listUserNotifications(req.user.id, {
      unreadOnly: req.query.unreadOnly === 'true',
      category: req.query.category ? String(req.query.category) : undefined,
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 15),
    });
    sendSuccess(res, 200, 'Notifications fetched', result.items, result.meta);
  } catch (error) {
    next(error);
  }
}

export async function unreadCountController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const count = await getUnreadNotificationCount(req.user.id);
    sendSuccess(res, 200, 'Unread count fetched', { unreadCount: count });
  } catch (error) {
    next(error);
  }
}

export async function markReadController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    await markNotificationRead(req.user.id, req.params.id);
    sendSuccess(res, 200, 'Notification marked as read');
  } catch (error) {
    next(error);
  }
}

export async function markAllReadController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    await markAllNotificationsRead(req.user.id);
    sendSuccess(res, 200, 'All notifications marked as read');
  } catch (error) {
    next(error);
  }
}

export async function deleteNotificationController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    await deleteUserNotification(req.user.id, req.params.id);
    sendSuccess(res, 200, 'Notification deleted');
  } catch (error) {
    next(error);
  }
}

export async function getNotificationPrefsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const prefs = await getNotificationPreferences(req.user.id);
    sendSuccess(res, 200, 'Notification preferences fetched', prefs);
  } catch (error) {
    next(error);
  }
}

export async function updateNotificationPrefsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const prefs = await updateNotificationPreferences(req.user.id, req.body);
    sendSuccess(res, 200, 'Notification preferences updated', prefs);
  } catch (error) {
    next(error);
  }
}

export async function uploadFileController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    if (!req.file) throw new AppError('File is required', 400);
    const category = z
      .enum(['PROFILE_PHOTO', 'GALLERY_PHOTO', 'HOROSCOPE_DOC', 'VERIFICATION_EVIDENCE'])
      .parse(req.body?.category ?? 'GALLERY_PHOTO');
    const uploaded = await uploadMediaAsset(req.user.id, req.file, category);
    sendSuccess(res, 201, 'File uploaded securely', uploaded);
  } catch (error) {
    next(error);
  }
}

export async function listFilesController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const files = await listUserMediaAssets(req.user.id);
    sendSuccess(res, 200, 'Files fetched', files);
  } catch (error) {
    next(error);
  }
}

export async function getFileAccessController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const access = await getAuthorizedMediaAccessUrl(
      req.user.id,
      req.user.role,
      req.params.id,
    );
    sendSuccess(res, 200, 'Authorized file access generated', access);
  } catch (error) {
    next(error);
  }
}

export async function deleteFileController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    await deleteMediaAsset(req.user.id, req.params.id);
    sendSuccess(res, 200, 'File deleted securely');
  } catch (error) {
    next(error);
  }
}
