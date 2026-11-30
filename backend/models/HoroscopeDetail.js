const mongoose = require('mongoose');

const horoscopeHouseSchema = new mongoose.Schema(
  { houseIndex: { type: Number, required: true }, planets: { type: [String], default: [] } },
  { _id: false }
);

const horoscopeDetailSchema = new mongoose.Schema({
  uid:               { type: String, required: true, unique: true },
  rasi:              { type: String, required: true },
  nakshatra:         { type: String, required: true },
  pada:              { type: Number, default: null },
  lagnam:            { type: String, required: true },
  gothram:           { type: String, required: true },
  dosham: {
    type: String,
    enum: ['NO_DOSHAM','CHEVVAI','RAHU_KETU','ANY','NOT_SPECIFIED'],
    default: 'NOT_SPECIFIED'
  },
  doshamDetails:           { type: String, default: null },
  birthDate:               { type: String, required: true },
  birthTime:               { type: String, required: true },
  birthPlace:              { type: String, required: true },
  rasiChart:               { type: [horoscopeHouseSchema], default: [] },
  navamsamChart:           { type: [horoscopeHouseSchema], default: [] },
  horoscopeDocUrl:         { type: String, default: null },
  horoscopeDocPath:        { type: String, default: null },
  horoscopeVisibility: {
    type: String,
    enum: ['MEMBERS','AUTHORIZED_ONLY','HIDDEN'],
    default: 'MEMBERS'
  },
  allowCompatibilityCheck: { type: Boolean, default: true },
  updatedAt:               { type: Date, default: Date.now },
}, { collection: 'horoscopeDetails' });

module.exports = mongoose.model('HoroscopeDetail', horoscopeDetailSchema);
