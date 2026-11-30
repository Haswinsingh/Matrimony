const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  messageId:       { type: String, required: true, unique: true },
  conversationId:  { type: String, required: true },
  participantUids: { type: [String], required: true },
  senderUid:       { type: String, required: true },
  recipientUid:    { type: String, required: true },
  messageType:     { type: String, enum: ['TEXT','IMAGE','SYSTEM'], default: 'TEXT' },
  messageText:     { type: String, default: '' },
  attachmentPath:  { type: String, default: null },
  attachmentUrl:   { type: String, default: null },
  deliveryStatus:  { type: String, enum: ['SENT','DELIVERED','READ'], default: 'SENT' },
  deliveredAt:     { type: Date, default: null },
  readAt:          { type: Date, default: null },
  deletedForUids:  { type: [String], default: [] },
  deletedForAll:   { type: Boolean, default: false },
  deletedAt:       { type: Date, default: null },
  createdAt:       { type: Date, default: Date.now },
}, { collection: 'messages' });

messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ senderUid: 1, createdAt: -1 });

module.exports = mongoose.model('Message', messageSchema);
