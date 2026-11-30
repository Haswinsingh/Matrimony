const mongoose = require('mongoose');

const privacySettingSchema = new mongoose.Schema({
  uid:                { type: String, required: true, unique: true },
  whoCanSendRequests: {
    type: String,
    enum: ['APPROVED_MEMBERS','OPPOSITE_GENDER_ONLY','NONE'],
    default: 'APPROVED_MEMBERS'
  },
  whoCanViewProfile: {
    type: String,
    enum: ['APPROVED_MEMBERS','ACCEPTED_ONLY','HIDDEN'],
    default: 'APPROVED_MEMBERS'
  },
  showOnlineStatus: { type: Boolean, default: true },
  showLastSeen:     { type: Boolean, default: true },
  whoCanViewPhotos: {
    type: String,
    enum: ['APPROVED_MEMBERS','ACCEPTED_ONLY'],
    default: 'APPROVED_MEMBERS'
  },
  allowChatPhotos:  { type: Boolean, default: true },
  allowWhatsApp:    { type: Boolean, default: false },
  allowPhoneShare:  { type: Boolean, default: false },
  updatedAt:        { type: Date, default: Date.now },
}, { collection: 'privacySettings' });

module.exports = mongoose.model('PrivacySetting', privacySettingSchema);
