const mongoose = require('mongoose');

const profileSchema = new mongoose.Schema({
  uid:               { type: String, required: true, unique: true },
  matrimonyId:       { type: String, default: null },
  role:              { type: String, enum: ['BRIDE','GROOM'], required: true },
  gender:            { type: String, enum: ['FEMALE','MALE'], required: true },
  status: {
    type: String,
    enum: ['DRAFT','PENDING_PAYMENT','PENDING_APPROVAL','APPROVED','REJECTED','SUSPENDED','DEACTIVATED'],
    default: 'DRAFT', required: true
  },
  isDiscoverable:     { type: Boolean, default: false },
  isVerified:         { type: Boolean, default: false },
  verificationBadge:  { type: String, enum: ['NONE','VERIFIED'], default: 'NONE' },
  registrationStep:   { type: Number, default: 1 },
  rejectionReason:    { type: String, default: null },
  fullName:           { type: String, required: true },
  dobYearMonth:       { type: String, required: true },
  age:                { type: Number, required: true },
  heightCm:           { type: Number, required: true },
  heightLabel:        { type: String, required: true },
  religion:           { type: String, required: true },
  community:          { type: String, required: true },
  caste:              { type: String, required: true },
  motherTongue:       { type: String, default: null },
  maritalStatus: {
    type: String,
    enum: ['NEVER_MARRIED','DIVORCED','WIDOWED','AWAITING_DIVORCE'],
    required: true
  },
  nativePlace:        { type: String, required: true },
  nativeDistrict:     { type: String, required: true },
  nativeState:        { type: String, default: null },
  currentLocation:    { type: String, required: true },
  currentCity:        { type: String, required: true },
  qualification:      { type: String, required: true },
  educationLevel: {
    type: String,
    enum: ['DIPLOMA','BACHELORS','MASTERS','DOCTORATE','PROFESSIONAL','OTHER'],
    required: true
  },
  institution:        { type: String, required: true },
  occupation:         { type: String, required: true },
  occupationCategory: { type: String, required: true },
  employmentType: {
    type: String,
    enum: ['PRIVATE','GOVERNMENT','BUSINESS','SELF_EMPLOYED','NOT_WORKING'],
    default: null
  },
  company:            { type: String, required: true },
  monthlySalaryInr:   { type: Number, required: true },
  annualSalaryInr:    { type: Number, required: true },
  workLocation:       { type: String, required: true },
  fatherOccupation:   { type: String, required: true },
  motherOccupation:   { type: String, required: true },
  brothersCount:      { type: Number, required: true },
  brothersMarried:    { type: Number, required: true },
  sistersCount:       { type: Number, required: true },
  sistersMarried:     { type: Number, required: true },
  familyBackground:   { type: String, required: true },
  familyType:         { type: String, enum: ['NUCLEAR','JOINT'], default: null },
  familyStatus:       { type: String, enum: ['MIDDLE_CLASS','UPPER_MIDDLE','AFFLUENT','TRADITIONAL'], default: null },
  familyValues:       { type: String, enum: ['TRADITIONAL','MODERATE','LIBERAL'], default: null },
  rasi:               { type: String, required: true },
  nakshatra:          { type: String, required: true },
  lagnam:             { type: String, required: true },
  gothram:            { type: String, required: true },
  dosham: {
    type: String,
    enum: ['NO_DOSHAM','CHEVVAI','RAHU_KETU','ANY','NOT_SPECIFIED'],
    default: 'NOT_SPECIFIED'
  },
  hasHoroscopeDoc:         { type: Boolean, default: false },
  mainPhotoUrl:            { type: String, default: null },
  additionalPhotoUrls:     { type: [String], default: [] },
  searchKeywords:          { type: [String], default: [] },
  matrimonyIdNormalized:   { type: String, default: null },
  paymentStatus:           { type: String, enum: ['UNPAID','PAID'], default: 'UNPAID' },
  submittedAt:             { type: Date, default: null },
  approvedAt:              { type: Date, default: null },
  approvedBy:              { type: String, default: null },
  createdAt:               { type: Date, default: Date.now },
  updatedAt:               { type: Date, default: Date.now },
}, { collection: 'profiles' });

profileSchema.index(
  { matrimonyId: 1 },
  { unique: true, partialFilterExpression: { matrimonyId: { $type: 'string' } } }
);
profileSchema.index({ isDiscoverable: 1, status: 1 });
profileSchema.index({ age: 1, heightCm: 1, rasi: 1, nakshatra: 1 });
profileSchema.index({ searchKeywords: 1 });
profileSchema.index({ currentCity: 1, status: 1 });

module.exports = mongoose.model('Profile', profileSchema);
