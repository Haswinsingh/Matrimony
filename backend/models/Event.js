const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  eventId:    { type: String, required: true, unique: true },
  eventName:  { type: String, required: true },
  eventNameTa: { type: String, default: null },
  eventCategory: {
    type: String,
    enum: ['MANAMALAI','INTRODUCTION_MEETING','COMMUNITY_GATHERING','MARRIAGE_MEET',
           'FAMILY_INTERACTION','CULTURAL_EVENT','ASSOCIATION_EVENT'],
    required: true
  },
  shortDescription:   { type: String, default: null },
  eventDescription:   { type: String, required: true },
  eventDescriptionTa: { type: String, default: null },
  eventPosterPath:    { type: String, default: null },
  eventPosterUrl:     { type: String, default: null },
  eventDate:          { type: String, required: true },
  startTime:          { type: String, required: true },
  endTime:            { type: String, required: true },
  venue:              { type: String, required: true },
  city:               { type: String, required: true },
  address:            { type: String, required: true },
  googleMapsUrl:      { type: String, default: null },
  associationName:    { type: String, required: true },
  organizerName:      { type: String, required: true },
  organizerContact:   { type: String, required: true },
  registrationFeeInr:        { type: Number, default: 50 },
  accompanyingFamilyFeeInr:  { type: Number, default: 0 },
  allowAccompanyingFamily:   { type: Boolean, default: false },
  maxFamilyMembers:          { type: Number, default: 0 },
  capacity:                  { type: Number, required: true },
  availableSeats:            { type: Number, required: true },
  registrationDeadline:      { type: String, required: true },
  registrationTerms:         { type: String, default: '' },
  cancellationPolicy:        { type: String, default: '' },
  refundPolicy:              { type: String, default: '' },
  eventStatus: {
    type: String,
    enum: ['DRAFT','PUBLISHED','POSTPONED','CANCELLED','COMPLETED'],
    default: 'DRAFT'
  },
  publishedAt:  { type: Date, default: null },
  createdBy:    { type: String, required: true },
  createdAt:    { type: Date, default: Date.now },
  updatedAt:    { type: Date, default: Date.now },
}, { collection: 'events' });

eventSchema.index({ eventStatus: 1, eventDate: 1 });
eventSchema.index({ city: 1, eventStatus: 1 });

module.exports = mongoose.model('Event', eventSchema);
