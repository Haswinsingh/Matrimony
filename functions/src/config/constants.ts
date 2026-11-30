export const COLLECTIONS = {
  USERS: 'users',
  PROFILES: 'profiles',
  PROFILE_PRIVATE: 'profilePrivate',
  PARTNER_PREFERENCES: 'partnerPreferences',
  HOROSCOPE_DETAILS: 'horoscopeDetails',
  HOROSCOPE_COMPATIBILITY: 'horoscopeCompatibility',
  PAYMENTS: 'payments',
  CONTACT_REQUESTS: 'contactRequests',
  CONVERSATIONS: 'conversations',
  MESSAGES: 'messages',
  WHATSAPP_CONSENTS: 'whatsappConsents',
  PRIVACY_SETTINGS: 'privacySettings',
  PRESENCE: 'presence',
  EVENTS: 'events',
  EVENT_REGISTRATIONS: 'eventRegistrations',
  EVENT_PAYMENTS: 'eventPayments',
  EVENT_CHECKINS: 'eventCheckIns',
  FAVOURITES: 'favourites',
  RECENTLY_VIEWED: 'recentlyViewed',
  REPORTS: 'reports',
  NOTIFICATIONS: 'notifications',
  NOTIFICATION_PREFERENCES: 'notificationPreferences',
  SUPPORT_INQUIRIES: 'supportInquiries',
  ADMINS: 'admins',
  APP_SETTINGS: 'appSettings',
  AUDIT_LOGS: 'auditLogs',
  COUNTERS: 'counters',
  RATE_LIMITS: 'rateLimits',
} as const;

export const BILLING_DEFAULTS = {
  REGISTRATION_FEE_INR: 100,
  REGISTRATION_FEE_PAISE: 10000,
  EVENT_DEFAULT_FEE_INR: 50,
  EVENT_DEFAULT_FEE_PAISE: 5000,
  CURRENCY: 'INR',
} as const;

export const PAYMENT_PURPOSES = {
  PROFILE_REGISTRATION: 'MATRIMONY_PROFILE_REGISTRATION',
  MATRIMONY_PROFILE_REGISTRATION: 'MATRIMONY_PROFILE_REGISTRATION',
  LEGACY_REGISTRATION_FEE: 'REGISTRATION_FEE',
  COMMUNITY_EVENT_REGISTRATION: 'COMMUNITY_EVENT_REGISTRATION',
  EVENT_REGISTRATION: 'COMMUNITY_EVENT_REGISTRATION',
} as const;

export const MATRIMONY_ID_CONFIG = {
  PREFIX: 'TM',
  COUNTER_DOC: 'matrimonyIdSeq',
  RECEIPT_COUNTER_DOC: 'receiptSeq',
  EVENT_REG_PREFIX: 'EVT',
  EVENT_REG_COUNTER_DOC: 'eventRegSeq',
} as const;

export const FUNCTIONS_REGION = 'asia-south1';
