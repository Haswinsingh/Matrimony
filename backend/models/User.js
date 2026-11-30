const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  uid: { type: String, required: true, unique: true }, // Firebase UID (legacy id)
  role: { type: String, enum: ['BRIDE', 'GROOM', 'ADMIN'], required: true },
  email: { type: String, default: null },
  phoneNumber: { type: String, default: null },
  phoneVerified: { type: Boolean, default: false },
  emailVerified: { type: Boolean, default: false },
  displayName: { type: String, required: true },
  preferredLanguage: { type: String, enum: ['en', 'ta'], default: 'en' },
  fcmTokens: { type: [String], default: [] },
  blockedUids: { type: [String], default: [] },
  accountStatus: { type: String, enum: ['ACTIVE', 'SUSPENDED', 'DEACTIVATED'], default: 'ACTIVE' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  lastLoginAt: { type: Date, default: null },
}, { collection: 'users' });

// Index on uid (unique) is already enforced by the schema.

module.exports = mongoose.model('User', userSchema);
