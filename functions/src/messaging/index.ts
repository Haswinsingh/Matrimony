import { onCall } from 'firebase-functions/v2/https';
import { requireAuth } from '../utils/errors';
import {
  deleteMessageHandler,
  endConversationHandler,
  getAuthorizedWhatsAppChannelHandler,
  getConversationMessagesHandler,
  getConversationsHandler,
  getPrivacySettingsHandler,
  markMessageDeliveredHandler,
  markMessageReadHandler,
  openConversationForMemberHandler,
  requestWhatsAppConsentHandler,
  respondWhatsAppConsentHandler,
  revokeWhatsAppConsentHandler,
  sendMessageHandler,
  updatePresenceStatusHandler,
  updatePrivacySettingsHandler,
} from './messagingService';

export const openConversationForMember = onCall(async (request) => {
  const uid = requireAuth(request);
  return openConversationForMemberHandler(uid, request.data);
});

export const getConversations = onCall(async (request) => {
  const uid = requireAuth(request);
  return getConversationsHandler(uid);
});

export const getConversationMessages = onCall(async (request) => {
  const uid = requireAuth(request);
  return getConversationMessagesHandler(uid, request.data);
});

export const sendMessage = onCall(async (request) => {
  const uid = requireAuth(request);
  return sendMessageHandler(uid, request.data);
});

export const markMessageDelivered = onCall(async (request) => {
  const uid = requireAuth(request);
  return markMessageDeliveredHandler(uid, request.data);
});

export const markMessageRead = onCall(async (request) => {
  const uid = requireAuth(request);
  return markMessageReadHandler(uid, request.data);
});

export const deleteMessage = onCall(async (request) => {
  const uid = requireAuth(request);
  return deleteMessageHandler(uid, request.data);
});

export const endConversation = onCall(async (request) => {
  const uid = requireAuth(request);
  return endConversationHandler(uid, request.data);
});

export const getPrivacySettings = onCall(async (request) => {
  const uid = requireAuth(request);
  return getPrivacySettingsHandler(uid);
});

export const updatePrivacySettings = onCall(async (request) => {
  const uid = requireAuth(request);
  return updatePrivacySettingsHandler(uid, request.data);
});

export const updatePresenceStatus = onCall(async (request) => {
  const uid = requireAuth(request);
  return updatePresenceStatusHandler(uid, request.data);
});

export const requestWhatsAppConsent = onCall(async (request) => {
  const uid = requireAuth(request);
  return requestWhatsAppConsentHandler(uid, request.data);
});

export const respondWhatsAppConsent = onCall(async (request) => {
  const uid = requireAuth(request);
  return respondWhatsAppConsentHandler(uid, request.data);
});

export const revokeWhatsAppConsent = onCall(async (request) => {
  const uid = requireAuth(request);
  return revokeWhatsAppConsentHandler(uid, request.data);
});

export const getAuthorizedWhatsAppChannel = onCall(async (request) => {
  const uid = requireAuth(request);
  return getAuthorizedWhatsAppChannelHandler(uid, request.data);
});
