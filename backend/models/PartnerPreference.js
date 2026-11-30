const mongoose = require('mongoose');

const partnerPreferenceSchema = new mongoose.Schema({
  uid:                      { type: String, required: true, unique: true },
  ageMin:                   { type: Number, required: true },
  ageMax:                   { type: Number, required: true },
  heightMinCm:              { type: Number, required: true },
  heightMaxCm:              { type: Number, required: true },
  preferredEducationLevels: { type: [String], default: [] },
  preferredOccupations:     { type: [String], default: [] },
  minAnnualSalaryInr:       { type: Number, default: 0 },
  preferredLocations:       { type: [String], default: [] },
  preferredRasis:           { type: [String], default: [] },
  preferredNakshatras:      { type: [String], default: [] },
  preferredMaritalStatuses: { type: [String], default: [] },
  familyPreferences:        { type: String, default: '' },
  updatedAt:                { type: Date, default: Date.now },
}, { collection: 'partnerPreferences' });

module.exports = mongoose.model('PartnerPreference', partnerPreferenceSchema);
