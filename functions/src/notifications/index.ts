import { onCall } from 'firebase-functions/v2/https';
import { requireAuth } from '../utils/errors';
import {
  deleteNotificationHandler,
  getNotificationsHandler,
  getUnreadNotificationCountHandler,
  markAllNotificationsReadHandler,
  markNotificationReadHandler,
  submitSupportInquiryHandler,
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
