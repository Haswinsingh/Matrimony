const mongoose = require('mongoose');

const supportInquirySchema = new mongoose.Schema({
  inquiryId:  { type: String, required: true, unique: true },
  uid:        { type: String, default: null },
  email:      { type: String, required: true },
  name:       { type: String, required: true },
  subject:    { type: String, required: true },
  message:    { type: String, required: true },
  status:     { type: String, enum: ['OPEN','IN_PROGRESS','RESOLVED','CLOSED'], default: 'OPEN' },
  resolvedBy: { type: String, default: null },
  adminNotes: { type: String, default: null },
  createdAt:  { type: Date, default: Date.now },
  updatedAt:  { type: Date, default: Date.now },
}, { collection: 'supportInquiries' });

module.exports = mongoose.model('SupportInquiry', supportInquirySchema);
