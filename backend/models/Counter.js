const mongoose = require('mongoose');

/**
 * Atomic counter.  _id examples: 'matrimonyIdSeq', 'receiptSeq', 'eventRegSeq'
 * Use findOneAndUpdate with $inc for concurrent-safe increments.
 */
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
}, { collection: 'counters' });

module.exports = mongoose.model('Counter', counterSchema);
