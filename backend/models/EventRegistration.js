const mongoose = require('mongoose');

const accompanyingMemberSchema = new mongoose.Schema(
  { name: String, relation: String }, { _id: false }
);

const participantDetailsSchema = new mongoose.Schema({
  fullName: String, matrimonyId: { type: String, default: null },
  gender: String, city: String,
}, { _id: false });

const eventRegistrationSchema = new mongoose.Schema({
  registrationId:      { type: String, required: true, unique: true },
  eventRegistrationId: { type: String, default: null },
  eventId:             { type: String, required: true },
  eventName:           { type: String, required: true },
  eventDate:           { type: String, required: true },
  startTime:           { type: String, required: true },
  eventVenue:          { type: String, required: true },
  eventCity:           { type: String, required: true },
  userUid:             { type: String, required: true },
  matrimonyId:         { type: String, default: null },
  participantType:     { type: String, enum: ['BRIDE','GROOM'], required: true },
  participantDetails:  participantDetailsSchema,
  accompanyingMembers: { type: [accompanyingMemberSchema], default: [] },
  seatsReserved:       { type: Number, required: true },
  baseFeeInr:          { type: Number, required: true },
  familyFeeInr:        { type: Number, default: 0 },
  totalAmountInr:      { type: Number, required: true },
  paymentPurpose:      { type: String, default: 'COMMUNITY_EVENT_REGISTRATION' },
  paymentStatus: {
    type: String,
    enum: ['CREATED','PENDING','SUCCESS','FAILED','REFUNDED'],
    default: 'PENDING'
  },
  paymentId:        { type: String, default: null },
  qrTokenReference: { type: String, default: null },
  registrationStatus: {
    type: String,
    enum: ['PENDING_PAYMENT','CONFIRMED','CANCELLED','REFUND_PENDING','REFUNDED','CHECKED_IN'],
    default: 'PENDING_PAYMENT'
  },
  registeredAt: { type: Date, default: Date.now },
  cancelledAt:  { type: Date, default: null },
  checkedInAt:  { type: Date, default: null },
  checkedInBy:  { type: String, default: null },
  updatedAt:    { type: Date, default: Date.now },
}, { collection: 'eventRegistrations' });

eventRegistrationSchema.index({ eventId: 1, userUid: 1 }, { unique: true });
eventRegistrationSchema.index({ userUid: 1, registrationStatus: 1 });
eventRegistrationSchema.index(
  { eventRegistrationId: 1 },
  { unique: true, partialFilterExpression: { eventRegistrationId: { $type: 'string' } } }
);

module.exports = mongoose.model('EventRegistration', eventRegistrationSchema);
