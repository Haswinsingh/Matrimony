export const COLLECTIONS = {
  USERS: 'users',
  PROFILES: 'profiles',
  PROFILE_PRIVATE: 'profilePrivate',
  PARTNER_PREFERENCES: 'partnerPreferences',
  HOROSCOPE_DETAILS: 'horoscopeDetails',
  PAYMENTS: 'payments',
  CONTACT_REQUESTS: 'contactRequests',
  FAVOURITES: 'favourites',
  RECENTLY_VIEWED: 'recentlyViewed',
  REPORTS: 'reports',
  NOTIFICATIONS: 'notifications',
  ADMINS: 'admins',
  APP_SETTINGS: 'appSettings',
  AUDIT_LOGS: 'auditLogs',
  COUNTERS: 'counters',
} as const;

export const BILLING_DEFAULTS = {
  REGISTRATION_FEE_INR: 100,
  REGISTRATION_FEE_PAISE: 10000,
  CURRENCY: 'INR',
} as const;

export const MATRIMONY_ID_CONFIG = {
  PREFIX: 'TM',
  COUNTER_DOC: 'matrimonyIdSeq',
  RECEIPT_COUNTER_DOC: 'receiptSeq',
} as const;

export const FUNCTIONS_REGION = 'asia-south1';
