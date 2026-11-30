'use strict';

const COLLECTION_ORDER = [
  'admins', 'appSettings', 'counters', 'users', 'profiles', 'profilePrivate',
  'partnerPreferences', 'horoscopeDetails', 'payments', 'eventPayments',
  'eventRegistrations', 'eventCheckIns', 'contactRequests', 'conversations',
  'messages', 'favourites', 'recentlyViewed', 'reports', 'notifications',
  'notificationPreferences', 'horoscopeCompatibility', 'supportInquiries',
  'auditLogs', 'processedWebhookEvents', 'rateLimits', 'privacySettings',
  'whatsappConsents', 'events', 'profileInterests', 'presence',
  'blockedMembers',
];

const MODEL_NAMES = {
  admins: 'Admin',
  appSettings: 'AppSetting',
  counters: 'Counter',
  users: 'User',
  profiles: 'Profile',
  profilePrivate: 'ProfilePrivate',
  partnerPreferences: 'PartnerPreference',
  horoscopeDetails: 'HoroscopeDetail',
  payments: 'Payment',
  eventPayments: 'EventPayment',
  eventRegistrations: 'EventRegistration',
  eventCheckIns: 'EventCheckIn',
  contactRequests: 'ContactRequest',
  conversations: 'Conversation',
  messages: 'Message',
  favourites: 'Shortlist',
  recentlyViewed: 'RecentlyViewed',
  reports: 'Report',
  notifications: 'Notification',
  notificationPreferences: 'NotificationPreference',
  horoscopeCompatibility: 'HoroscopeCompatibility',
  supportInquiries: 'SupportInquiry',
  auditLogs: 'AuditLog',
  processedWebhookEvents: 'ProcessedWebhookEvent',
  rateLimits: 'RateLimit',
  privacySettings: 'PrivacySetting',
  whatsappConsents: 'WhatsAppConsent',
  events: 'Event',
  profileInterests: 'ProfileInterest',
  presence: 'Presence',
  blockedMembers: 'BlockedMember',
};

const UPSERT_KEYS = {
  admins: 'uid',
  appSettings: 'settingId',
  counters: '_id',
  users: 'uid',
  profiles: 'uid',
  profilePrivate: 'uid',
  partnerPreferences: 'uid',
  horoscopeDetails: 'uid',
  payments: 'razorpayOrderId',
  eventPayments: 'razorpayOrderId',
  eventRegistrations: 'registrationId',
  eventCheckIns: 'checkInId',
  contactRequests: 'requestId',
  conversations: 'conversationId',
  messages: 'messageId',
  favourites: 'legacyFirestoreId',
  recentlyViewed: 'legacyFirestoreId',
  reports: 'reportId',
  notifications: 'notificationId',
  notificationPreferences: 'uid',
  horoscopeCompatibility: 'reportId',
  supportInquiries: 'inquiryId',
  auditLogs: 'logId',
  processedWebhookEvents: 'eventId',
  rateLimits: 'limitId',
  privacySettings: 'uid',
  whatsappConsents: 'legacyFirestoreId',
  events: 'eventId',
  profileInterests: 'id',
  presence: 'uid',
  blockedMembers: 'legacyFirestoreId',
};

const DATE_FIELDS = new Set([
  'createdAt', 'updatedAt', 'lastLoginAt', 'submittedAt', 'approvedAt',
  'verifiedAt', 'respondedAt', 'registeredAt', 'cancelledAt', 'checkedInAt',
  'lastMessageAt', 'endedAt', 'consentedAt', 'revokedAt', 'deletedAt',
  'readAt', 'publishedAt', 'processedAt', 'resetAt', 'calculatedAt',
  'viewedAt', 'capturedAt', 'paidAt', 'deliveredAt', 'resolvedAt',
]);

function transformDates(value) {
  if (Array.isArray(value)) return value.map(transformDates);
  if (!value || typeof value !== 'object') return value;
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (item && typeof item === 'object' && Number.isInteger(item._seconds)) {
      out[key] = new Date(item._seconds * 1000 + Math.floor((item._nanoseconds || 0) / 1e6));
    } else if (DATE_FIELDS.has(key) && typeof item === 'string') {
      const date = new Date(item);
      out[key] = Number.isNaN(date.getTime()) ? item : date;
    } else {
      out[key] = transformDates(item);
    }
  }
  return out;
}

function transformDocument(collection, raw) {
  if (!raw || typeof raw._firestoreId !== 'string' || !raw._firestoreId) {
    throw new Error('Export document is missing its Firestore document ID.');
  }
  const { _firestoreId, ...rest } = raw;
  const doc = transformDates(rest);
  doc.legacyFirestoreId = _firestoreId;

  if (collection === 'counters') doc._id = doc._id || _firestoreId;

  const idFields = {
    admins: 'uid', users: 'uid', profiles: 'uid', profilePrivate: 'uid',
    partnerPreferences: 'uid', horoscopeDetails: 'uid',
    payments: 'paymentId', eventPayments: 'paymentId',
    eventRegistrations: 'registrationId', eventCheckIns: 'checkInId',
    contactRequests: 'requestId', conversations: 'conversationId',
    messages: 'messageId', whatsappConsents: 'consentId',
    notifications: 'notificationId', reports: 'reportId',
    auditLogs: 'logId', appSettings: 'settingId',
    supportInquiries: 'inquiryId', profileInterests: 'id',
    events: 'eventId',
  };
  if (idFields[collection]) doc[idFields[collection]] = doc[idFields[collection]] || _firestoreId;

  if (['admins', 'users', 'profiles', 'profilePrivate', 'partnerPreferences', 'horoscopeDetails'].includes(collection)) {
    doc.uid = doc.uid || _firestoreId;
  }
  if (collection === 'payments') {
    doc.orderId = doc.orderId || _firestoreId;
    doc.razorpayOrderId = doc.razorpayOrderId || doc.orderId;
    if (doc.purpose === 'REGISTRATION_FEE') doc.purpose = 'MATRIMONY_PROFILE_REGISTRATION';
    if (doc.status === 'CAPTURED') doc.status = 'SUCCESS';
  }
  if (collection === 'eventPayments') {
    doc.orderId = doc.orderId || _firestoreId;
    doc.razorpayOrderId = doc.razorpayOrderId || doc.orderId;
  }
  if (collection === 'favourites' || collection === 'recentlyViewed') {
    doc.ownerUid = doc.ownerUid || doc.uid || _firestoreId.split('_')[0];
    doc.targetUid = doc.targetUid || _firestoreId.slice(doc.ownerUid.length + 1);
    if (!doc.targetUid) throw new Error(`${collection} document ${_firestoreId} has no targetUid.`);
  }
  if (collection === 'profileInterests') {
    doc.id = doc.id || _firestoreId;
    doc.uid = doc.uid || _firestoreId.split('_')[0];
    doc.targetUid = doc.targetUid || _firestoreId.slice(doc.uid.length + 1);
  }
  if (collection === 'processedWebhookEvents') doc.eventId = doc.eventId || _firestoreId;
  if (collection === 'rateLimits') doc.limitId = doc.limitId || _firestoreId;
  if (collection === 'presence') doc.uid = doc.uid || _firestoreId;
  if (collection === 'blockedMembers') doc.legacyId = doc.legacyId || _firestoreId;
  return doc;
}

function loadModels() {
  const models = {};
  for (const [collection, modelName] of Object.entries(MODEL_NAMES)) {
    models[collection] = require(`../models/${modelName}`);
  }
  return models;
}

module.exports = {
  COLLECTION_ORDER,
  MODEL_NAMES,
  UPSERT_KEYS,
  transformDates,
  transformDocument,
  loadModels,
};
