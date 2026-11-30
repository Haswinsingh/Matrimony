/**
 * Atomic Matrimony ID and receipt/event-registration ID generator.
 *
 * Uses MongoDB findOneAndUpdate + $inc for concurrency-safe sequences.
 * Format: TM<YYYY><6-digit seq>  e.g. TM2026000142
 */
'use strict';

const Counter = require('../models/Counter');

const IDS = {
  MATRIMONY:   'matrimonyIdSeq',
  RECEIPT:     'receiptSeq',
  EVENT_REG:   'eventRegSeq',
};

async function _nextSeq(counterId) {
  const doc = await Counter.findOneAndUpdate(
    { _id: counterId },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return doc.seq;
}

/** Returns a unique Matrimony ID, e.g. TM2026000142 */
async function generateMatrimonyId() {
  const year = new Date().getFullYear();
  const seq  = await _nextSeq(IDS.MATRIMONY);
  return `TM${year}${String(seq).padStart(6, '0')}`;
}

/** Returns a unique receipt number, e.g. RCPT2026000001 */
async function generateReceiptNumber() {
  const year = new Date().getFullYear();
  const seq  = await _nextSeq(IDS.RECEIPT);
  return `RCPT${year}${String(seq).padStart(6, '0')}`;
}

/** Returns a unique event-registration ID, e.g. EVT-2026-000001 */
async function generateEventRegistrationId() {
  const year = new Date().getFullYear();
  const seq  = await _nextSeq(IDS.EVENT_REG);
  return `EVT-${year}-${String(seq).padStart(6, '0')}`;
}

/**
 * Seeds a counter to at least minSeq without lowering an existing sequence.
 * Call after importing existing Firestore records so new IDs
 * never collide with migrated data.
 */
async function seedCounterIfNeeded(counterId, minSeq) {
  await Counter.findOneAndUpdate(
    { _id: counterId },
    { $max: { seq: minSeq } },
    { upsert: true, new: true }
  );
}

module.exports = {
  generateMatrimonyId,
  generateReceiptNumber,
  generateEventRegistrationId,
  seedCounterIfNeeded,
  COUNTER_IDS: IDS,
};
