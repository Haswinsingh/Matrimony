const mongoose = require('mongoose');

const recentlyViewedSchema = new mongoose.Schema({
  legacyId:  { type: String, unique: true, sparse: true },
  ownerUid:  { type: String, required: true },
  targetUid: { type: String, required: true },
  viewedAt:  { type: Date, default: Date.now },
}, { collection: 'recentlyViewed' });

recentlyViewedSchema.index({ ownerUid: 1, viewedAt: -1 });

module.exports = mongoose.model('RecentlyViewed', recentlyViewedSchema);
