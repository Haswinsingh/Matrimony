const mongoose = require('mongoose');

const notificationPreferenceSchema = new mongoose.Schema({
  uid:                { type: String, required: true, unique: true },
  inAppEnabled:       { type: Boolean, default: true },
  pushEnabled:        { type: Boolean, default: true },
  emailEnabled:       { type: Boolean, default: true },
  whatsappEnabled:    { type: Boolean, default: false },
  eventAnnouncements: { type: Boolean, default: true },
  messageAlerts:      { type: Boolean, default: true },
  contactAlerts:      { type: Boolean, default: true },
  paymentAlerts:      { type: Boolean, default: true },
  updatedAt:          { type: Date, default: Date.now },
}, { collection: 'notificationPreferences' });

module.exports = mongoose.model('NotificationPreference', notificationPreferenceSchema);
