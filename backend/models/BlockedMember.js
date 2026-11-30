const mongoose = require('mongoose');

const blockedMemberSchema = new mongoose.Schema({
  legacyId:   { type: String, unique: true, sparse: true },
  blockerUid: { type: String, required: true },
  blockedUid: { type: String, required: true },
  reason:     { type: String, default: null },
  createdAt:  { type: Date, default: Date.now },
}, { collection: 'blockedMembers' });

blockedMemberSchema.index({ blockerUid: 1, blockedUid: 1 }, { unique: true });

module.exports = mongoose.model('BlockedMember', blockedMemberSchema);
