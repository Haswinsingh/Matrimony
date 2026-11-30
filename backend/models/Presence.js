'use strict';

const mongoose = require('mongoose');

const presenceSchema = new mongoose.Schema({
  uid: { type: String, required: true, unique: true },
  online: { type: Boolean, default: false },
  lastSeenAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
}, { collection: 'presence' });

presenceSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

module.exports = mongoose.model('Presence', presenceSchema);
