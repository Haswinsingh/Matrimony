const mongoose = require('mongoose');

const eventCheckInSchema = new mongoose.Schema({
  checkInId:           { type: String, required: true, unique: true },
  eventId:             { type: String, required: true },
  registrationId:      { type: String, required: true },
  eventRegistrationId: { type: String, required: true },
  userUid:             { type: String, required: true },
  matrimonyId:         { type: String, default: null },
  participantType:     { type: String, enum: ['BRIDE','GROOM'], required: true },
  checkedInBy:         { type: String, required: true },
  checkedInAt:         { type: Date, required: true },
}, { collection: 'eventCheckIns' });

eventCheckInSchema.index({ eventId: 1, userUid: 1 }, { unique: true });

module.exports = mongoose.model('EventCheckIn', eventCheckInSchema);
