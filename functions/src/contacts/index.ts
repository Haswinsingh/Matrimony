import { onCall } from 'firebase-functions/v2/https';
import { requireAuth } from '../utils/errors';
import {
  blockMemberHandler,
  cancelContactRequestHandler,
  getAuthorizedContactDetailsHandler,
  getBlockedMembersHandler,
  getContactAccessStatusHandler,
  getIncomingContactRequestsHandler,
  getMySubmittedReportsHandler,
  getOutgoingContactRequestsHandler,
  reportMemberHandler,
  respondToContactRequestHandler,
  sendContactRequestHandler,
  unblockMemberHandler,
} from './contactService';

export const sendContactRequest = onCall(async (request) => {
  const uid = requireAuth(request);
  return sendContactRequestHandler(uid, request.data);
});

export const getIncomingContactRequests = onCall(async (request) => {
  const uid = requireAuth(request);
  return getIncomingContactRequestsHandler(uid, request.data);
});

export const getOutgoingContactRequests = onCall(async (request) => {
  const uid = requireAuth(request);
  return getOutgoingContactRequestsHandler(uid, request.data);
});

export const respondToContactRequest = onCall(async (request) => {
  const uid = requireAuth(request);
  return respondToContactRequestHandler(uid, request.data);
});

export const cancelContactRequest = onCall(async (request) => {
  const uid = requireAuth(request);
  return cancelContactRequestHandler(uid, request.data);
});

export const getContactAccessStatus = onCall(async (request) => {
  const uid = requireAuth(request);
  return getContactAccessStatusHandler(uid, request.data);
});

export const getAuthorizedContactDetails = onCall(async (request) => {
  const uid = requireAuth(request);
  return getAuthorizedContactDetailsHandler(uid, request.data);
});

export const blockMember = onCall(async (request) => {
  const uid = requireAuth(request);
  return blockMemberHandler(uid, request.data);
});

export const unblockMember = onCall(async (request) => {
  const uid = requireAuth(request);
  return unblockMemberHandler(uid, request.data);
});

export const getBlockedMembers = onCall(async (request) => {
  const uid = requireAuth(request);
  return getBlockedMembersHandler(uid);
});

export const reportMember = onCall(async (request) => {
  const uid = requireAuth(request);
  return reportMemberHandler(uid, request.data);
});

export const getMySubmittedReports = onCall(async (request) => {
  const uid = requireAuth(request);
  return getMySubmittedReportsHandler(uid);
});
