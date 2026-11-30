'use strict';

const mongoose = require('mongoose');

const profileInterestSchema = new mongoose.Schema({
  id: { type: String, required: true },
  uid: { type: String, required: true },
  targetUid: { type: String, required: true },
  targetMatrimonyId: { type: String, default: null },
  note: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
}, { collection: 'profileInterests' });

profileInterestSchema.index({ uid: 1, targetUid: 1 }, { unique: true });
profileInterestSchema.index({ targetUid: 1, createdAt: -1 });

module.exports = mongoose.model('ProfileInterest', profileInterestSchema);
