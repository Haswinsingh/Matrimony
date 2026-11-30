const mongoose = require('mongoose');

const memberSummarySchema = new mongoose.Schema({
  uid: String, matrimonyId: { type: String, default: null },
  fullName: String, gender: String, rasi: String, nakshatra: String,
  pada: { type: Number, default: null }, lagnam: String, dosham: String,
  hasHoroscopeDoc: Boolean,
}, { _id: false });

const ruleResultSchema = new mongoose.Schema({
  key: String, nameEn: String, nameTa: String, status: String,
  enabled: Boolean, configured: Boolean,
  source: { type: String, default: null }, version: { type: String, default: null },
  explanationEn: String, explanationTa: String,
  traditionalInterpretationEn: { type: String, default: null },
  traditionalInterpretationTa: { type: String, default: null },
}, { _id: false });

const horoscopeCompatibilitySchema = new mongoose.Schema({
  reportId:         { type: String, required: true, unique: true },
  brideUid:         { type: String, required: true },
  groomUid:         { type: String, required: true },
  brideMatrimonyId: { type: String, default: null },
  groomMatrimonyId: { type: String, default: null },
  brideSummary:     memberSummarySchema,
  groomSummary:     memberSummarySchema,
  results:              { type: [ruleResultSchema], default: [] },
  configuredResults:    { type: [ruleResultSchema], default: [] },
  unconfiguredRules:    { type: [ruleResultSchema], default: [] },
  indeterminateResults: { type: [ruleResultSchema], default: [] },
  passedCount:          { type: Number, default: 0 },
  failedCount:          { type: Number, default: 0 },
  indeterminateCount:   { type: Number, default: 0 },
  unconfiguredCount:    { type: Number, default: 0 },
  configuredCount:      { type: Number, default: 0 },
  minimumPassCount:     { type: Number, default: 0 },
  overallStatus: {
    type: String,
    enum: ['MATCHED','PARTIAL_MATCH','NOT_COMPATIBLE','INSUFFICIENT_DATA','NOT_CONFIGURED'],
    required: true
  },
  ruleSetVersion:  { type: String, required: true },
  calculatedAt:    { type: Date, required: true },
  disclaimerEn:    { type: String, default: '' },
  disclaimerTa:    { type: String, default: '' },
  traditionalInterpretationEn: { type: String, default: null },
  traditionalInterpretationTa: { type: String, default: null },
  cached:              { type: Boolean, default: false },
  isStaleRuleVersion:  { type: Boolean, default: false },
}, { collection: 'horoscopeCompatibility' });

horoscopeCompatibilitySchema.index({ brideUid: 1, groomUid: 1 });

module.exports = mongoose.model('HoroscopeCompatibility', horoscopeCompatibilitySchema);
