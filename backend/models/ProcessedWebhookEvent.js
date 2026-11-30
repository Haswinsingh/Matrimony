const mongoose = require('mongoose');

const processedWebhookEventSchema = new mongoose.Schema({
  eventId:     { type: String, required: true, unique: true },
  eventType:   { type: String, default: null },
  processedAt: { type: Date, default: Date.now },
}, { collection: 'processedWebhookEvents' });

module.exports = mongoose.model('ProcessedWebhookEvent', processedWebhookEventSchema);
