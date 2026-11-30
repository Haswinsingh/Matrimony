const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema({
  conversationId:          { type: String, required: true, unique: true },
  participantUids:         { type: [String], required: true },
  participantMatrimonyIds: { type: Map, of: String, default: {} },
  participantNames:        { type: Map, of: String, default: {} },
  participantPhotos:       { type: Map, of: String, default: {} },
  contactRequestId:        { type: String, required: true },
  lastMessage:             { type: String, default: '' },
  lastMessageType:         { type: String, enum: ['TEXT','IMAGE','SYSTEM'], default: 'TEXT' },
  lastMessageAt:           { type: Date, default: null },
  lastMessageSenderUid:    { type: String, default: null },
  unreadCounts:            { type: Map, of: Number, default: {} },
  conversationStatus: {
    type: String,
    enum: ['ACTIVE','ENDED','BLOCKED'],
    default: 'ACTIVE'
  },
  endedBy:   { type: String, default: null },
  endedAt:   { type: Date, default: null },
  blockedBy: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
}, { collection: 'conversations' });

conversationSchema.index({ participantUids: 1 });
conversationSchema.index({ conversationStatus: 1, lastMessageAt: -1 });

module.exports = mongoose.model('Conversation', conversationSchema);
