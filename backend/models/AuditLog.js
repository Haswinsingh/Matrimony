const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  logId:            { type: String, required: true, unique: true },
  actorUid:         { type: String, required: true },
  actorRole:        { type: String, required: true },
  action:           { type: String, required: true },
  targetCollection: { type: String, required: true },
  targetId:         { type: String, required: true },
  metadata:         { type: mongoose.Schema.Types.Mixed, default: {} },
  createdAt:        { type: Date, default: Date.now },
}, { collection: 'auditLogs' });

auditLogSchema.index({ actorUid: 1, createdAt: -1 });
auditLogSchema.index({ targetCollection: 1, targetId: 1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
