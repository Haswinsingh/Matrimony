const mongoose = require('mongoose');

const whatsAppConsentSchema = new mongoose.Schema({
  consentId:      { type: String, required: true, unique: true },
  conversationId: { type: String, required: true },
  memberUid:      { type: String, required: true },
  peerUid:        { type: String, required: true },
  requestedByUid: { type: String, required: true },
  consentStatus: {
    type: String,
    enum: ['NONE','PENDING','GRANTED','REJECTED','REVOKED'],
    default: 'PENDING'
  },
  consentedAt: { type: Date, default: null },
  revokedAt:   { type: Date, default: null },
  createdAt:   { type: Date, default: Date.now },
  updatedAt:   { type: Date, default: Date.now },
}, { collection: 'whatsappConsents' });

whatsAppConsentSchema.index({ conversationId: 1, memberUid: 1 }, { unique: true });

module.exports = mongoose.model('WhatsAppConsent', whatsAppConsentSchema);
