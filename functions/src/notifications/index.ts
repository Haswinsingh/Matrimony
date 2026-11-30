import { onCall } from 'firebase-functions/v2/https';
import { requireAuth } from '../utils/errors';
import {
  deleteNotificationHandler,
  getNotificationPreferencesHandler,
  getNotificationsHandler,
  getUnreadNotificationCountHandler,
  markAllNotificationsReadHandler,
  markNotificationReadHandler,
  registerFcmTokenHandler,
  submitSupportInquiryHandler,
  updateNotificationPreferencesHandler,
} from './notificationService';

export const getNotifications = onCall(async (request) => {
  const uid = requireAuth(request);
  return getNotificationsHandler(uid, request.data);
});

export const markNotificationRead = onCall(async (request) => {
  const uid = requireAuth(request);
  return markNotificationReadHandler(uid, request.data);
});

export const markAllNotificationsRead = onCall(async (request) => {
  const uid = requireAuth(request);
  return markAllNotificationsReadHandler(uid);
});

export const deleteNotification = onCall(async (request) => {
  const uid = requireAuth(request);
  return deleteNotificationHandler(uid, request.data);
});

export const getUnreadNotificationCount = onCall(async (request) => {
  const uid = requireAuth(request);
  return getUnreadNotificationCountHandler(uid);
});

export const submitSupportInquiry = onCall(async (request) => {
  const uid = request.auth?.uid ?? null;
  return submitSupportInquiryHandler(uid, request.data);
});

export const getNotificationPreferences = onCall(async (request) => {
  const uid = requireAuth(request);
  return getNotificationPreferencesHandler(uid);
});

export const updateNotificationPreferences = onCall(async (request) => {
  const uid = requireAuth(request);
  return updateNotificationPreferencesHandler(uid, request.data);
});

export const registerFcmToken = onCall(async (request) => {
  const uid = requireAuth(request);
  return registerFcmTokenHandler(uid, request.data);
});
