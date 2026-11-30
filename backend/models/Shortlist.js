const mongoose = require('mongoose');

const shortlistSchema = new mongoose.Schema({
  legacyId:  { type: String, unique: true, sparse: true },
  ownerUid:  { type: String, required: true },
  targetUid: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
}, { collection: 'shortlists' });

shortlistSchema.index({ ownerUid: 1, targetUid: 1 }, { unique: true });

module.exports = mongoose.model('Shortlist', shortlistSchema);
