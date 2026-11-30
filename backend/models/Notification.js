const mongoose = require('mongoose');

const NOTIFICATION_TYPES = [
  'PAYMENT_SUCCESS','PAYMENT_FAILED','PROFILE_APPROVED','PROFILE_REJECTED',
  'PROFILE_SUSPENDED','PROFILE_REACTIVATED','CONTACT_REQUEST','CONTACT_ACCEPTED',
  'CONTACT_REJECTED','CONTACT_CANCELLED','NEW_MESSAGE','WHATSAPP_CONSENT_REQUEST',
  'WHATSAPP_CONSENT_ACCEPTED','EVENT_ANNOUNCEMENT','EVENT_REGISTRATION_CONFIRMED',
  'EVENT_REMINDER','EVENT_CANCELLED','EVENT_POSTPONED','EVENT_UPDATED',
  'EVENT_CHECKED_IN','ADMIN_ANNOUNCEMENT','SYSTEM'
];

const notificationSchema = new mongoose.Schema({
  notificationId: { type: String, required: true, unique: true },
  uid:            { type: String, required: true },
  type:           { type: String, enum: NOTIFICATION_TYPES, required: true },
  titleEn:        { type: String, required: true },
  titleTa:        { type: String, required: true },
  bodyEn:         { type: String, required: true },
  bodyTa:         { type: String, required: true },
  link:           { type: String, default: null },
  dedupeKey:      { type: String, default: null },
  read:           { type: Boolean, default: false },
  readAt:         { type: Date, default: null },
  deleted:        { type: Boolean, default: false },
  deletedAt:      { type: Date, default: null },
  createdAt:      { type: Date, default: Date.now },
}, { collection: 'notifications' });

notificationSchema.index({ uid: 1, deleted: 1, createdAt: -1 });
notificationSchema.index({ uid: 1, read: 1 });
notificationSchema.index({ dedupeKey: 1 }, { sparse: true });

module.exports = mongoose.model('Notification', notificationSchema);
