const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
  reportId:            { type: String, required: true, unique: true },
  reporterUid:         { type: String, required: true },
  reportedUid:         { type: String, required: true },
  reportedMatrimonyId: { type: String, required: true },
  reason: {
    type: String,
    enum: ['FAKE_PROFILE','INAPPROPRIATE_CONTENT','INAPPROPRIATE_MESSAGE',
           'INAPPROPRIATE_IMAGE','HARASSMENT','SCAM','OTHER'],
    required: true
  },
  description: { type: String, default: '' },
  status: {
    type: String,
    enum: ['OPEN','UNDER_REVIEW','RESOLVED','DISMISSED'],
    default: 'OPEN'
  },
  adminNotes:  { type: String, default: null },
  resolvedBy:  { type: String, default: null },
  createdAt:   { type: Date, default: Date.now },
  updatedAt:   { type: Date, default: Date.now },
}, { collection: 'reports' });

reportSchema.index({ reportedUid: 1, status: 1 });

module.exports = mongoose.model('Report', reportSchema);
