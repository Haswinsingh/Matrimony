const mongoose = require('mongoose');

const profilePrivateSchema = new mongoose.Schema({
  uid:                   { type: String, required: true, unique: true },
  mobileNumber:          { type: String, required: true },
  whatsappNumber:        { type: String, default: null },
  email:                 { type: String, required: true },
  exactDob:              { type: String, required: true },
  fatherName:            { type: String, required: true },
  motherName:            { type: String, required: true },
  familyAddress:         { type: String, required: true },
  familyIncomeInr:       { type: Number, default: null },
  contactVisibility:     { type: String, enum: ['ON_REQUEST','HIDDEN'], default: 'HIDDEN' },
  allowWhatsAppOnAccept: { type: Boolean, default: false },
  horoscopePrivateNotes: { type: String, default: null },
  updatedAt:             { type: Date, default: Date.now },
}, { collection: 'profilePrivates' });

module.exports = mongoose.model('ProfilePrivate', profilePrivateSchema);
