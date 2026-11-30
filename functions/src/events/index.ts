import { onCall } from 'firebase-functions/v2/https';
import { EVENT_QR_SIGNING_SECRET } from '../config/secrets';
import { requireActiveAdmin, requireAuth } from '../utils/errors';
import {
  cancelEventHandler,
  cancelEventRegistrationHandler,
  checkInParticipantHandler,
  createEventHandler,
  createEventRegistrationHandler,
  exportEventParticipantsHandler,
  generateEventPassHandler,
  getEventDetailsHandler,
  getEventParticipantsHandler,
  getEventRevenueReportHandler,
  getMyEventRegistrationsHandler,
  getUpcomingEventsHandler,
  postponeEventHandler,
  processEventRefundHandler,
  publishEventHandler,
  sendEventAnnouncementHandler,
  updateEventHandler,
  verifyEventQRCodeHandler,
} from './eventService';

export const getUpcomingEvents = onCall(async (request) => {
  const isAdminCaller = request.auth?.token?.role === 'ADMIN';
  return getUpcomingEventsHandler(request.data, isAdminCaller);
});

export const getEventDetails = onCall(async (request) => {
  const callerUid = request.auth?.uid ?? null;
  const isAdminCaller = request.auth?.token?.role === 'ADMIN';
  return getEventDetailsHandler(callerUid, isAdminCaller, request.data);
});

export const createEventRegistration = onCall(
  { secrets: [EVENT_QR_SIGNING_SECRET] },
  async (request) => {
    const uid = requireAuth(request);
    return createEventRegistrationHandler(uid, request.data);
  }
);

export const getMyEventRegistrations = onCall(async (request) => {
  const uid = requireAuth(request);
  return getMyEventRegistrationsHandler(uid);
});

export const cancelEventRegistration = onCall(async (request) => {
  const uid = requireAuth(request);
  return cancelEventRegistrationHandler(uid, request.data);
});

export const generateEventPass = onCall(async (request) => {
  const uid = requireAuth(request);
  return generateEventPassHandler(uid, request.data);
});

export const createEvent = onCall(async (request) => {
  const { uid } = await requireActiveAdmin(request);
  return createEventHandler(uid, request.data);
});

export const updateEvent = onCall(async (request) => {
  const { uid } = await requireActiveAdmin(request);
  return updateEventHandler(uid, request.data);
});

export const publishEvent = onCall(async (request) => {
  const { uid } = await requireActiveAdmin(request);
  return publishEventHandler(uid, request.data);
});

export const cancelEvent = onCall(async (request) => {
  const { uid } = await requireActiveAdmin(request);
  return cancelEventHandler(uid, request.data);
});

export const postponeEvent = onCall(async (request) => {
  const { uid } = await requireActiveAdmin(request);
  return postponeEventHandler(uid, request.data);
});

export const sendEventAnnouncement = onCall(async (request) => {
  const { uid } = await requireActiveAdmin(request);
  return sendEventAnnouncementHandler(uid, request.data);
});

export const getEventParticipants = onCall(async (request) => {
  await requireActiveAdmin(request);
  return getEventParticipantsHandler(request.data);
});

export const exportEventParticipants = onCall(async (request) => {
  const { uid } = await requireActiveAdmin(request);
  return exportEventParticipantsHandler(uid, request.data);
});

export const getEventRevenueReport = onCall(async (request) => {
  await requireActiveAdmin(request);
  return getEventRevenueReportHandler(request.data);
});

export const verifyEventQRCode = onCall(
  { secrets: [EVENT_QR_SIGNING_SECRET] },
  async (request) => {
    await requireActiveAdmin(request);
    return verifyEventQRCodeHandler(request.data);
  }
);

export const checkInParticipant = onCall(
  { secrets: [EVENT_QR_SIGNING_SECRET] },
  async (request) => {
    const { uid } = await requireActiveAdmin(request);
    return checkInParticipantHandler(uid, request.data);
  }
);

export const processEventRefund = onCall(async (request) => {
  const { uid } = await requireActiveAdmin(request);
  return processEventRefundHandler(uid, request.data);
});
