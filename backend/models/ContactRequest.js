const mongoose = require('mongoose');

const contactRequestSchema = new mongoose.Schema({
  requestId:            { type: String, required: true, unique: true },
  senderUid:            { type: String, required: true },
  receiverUid:          { type: String, required: true },
  senderMatrimonyId:    { type: String, required: true },
  receiverMatrimonyId:  { type: String, required: true },
  message:              { type: String, default: '' },
  status: {
    type: String,
    enum: ['PENDING','ACCEPTED','REJECTED','CANCELLED','BLOCKED'],
    default: 'PENDING'
  },
  revokedReason: { type: String, default: null },
  respondedAt:   { type: Date, default: null },
  createdAt:     { type: Date, default: Date.now },
  updatedAt:     { type: Date, default: Date.now },
}, { collection: 'contactRequests' });

contactRequestSchema.index({ senderUid: 1, receiverUid: 1 });
contactRequestSchema.index({ receiverUid: 1, status: 1 });

module.exports = mongoose.model('ContactRequest', contactRequestSchema);
