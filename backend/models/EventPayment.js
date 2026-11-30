const mongoose = require('mongoose');

const eventPaymentSchema = new mongoose.Schema({
  paymentId:                 { type: String, required: true, unique: true },
  orderId:                   { type: String, required: true },
  razorpayOrderId:           { type: String, required: true, unique: true },
  razorpayPaymentId:         { type: String, default: null },
  userUid:                   { type: String, required: true },
  matrimonyId:               { type: String, default: null },
  eventId:                   { type: String, required: true },
  registrationId:            { type: String, required: true },
  paymentPurpose:            { type: String, default: 'COMMUNITY_EVENT_REGISTRATION' },
  amountInr:                 { type: Number, required: true },
  amountPaise:               { type: Number, required: true },
  currency:                  { type: String, default: 'INR' },
  paymentStatus: {
    type: String,
    enum: ['CREATED','PENDING','SUCCESS','FAILED','REFUNDED'],
    default: 'CREATED'
  },
  razorpaySignatureVerified: { type: Boolean, default: false },
  webhookVerified:           { type: Boolean, default: false },
  webhookEventId:            { type: String, default: null },
  receiptNumber:             { type: String, default: null },
  paymentMethod:             { type: String, default: null },
  failureReason:             { type: String, default: null },
  refundStatus: {
    type: String,
    enum: ['NONE','PENDING','PROCESSED','FAILED'],
    default: 'NONE'
  },
  refundAmount:    { type: Number, default: null },
  refundReference: { type: String, default: null },
  refundReason:    { type: String, default: null },
  verifiedAt:      { type: Date, default: null },
  createdAt:       { type: Date, default: Date.now },
  updatedAt:       { type: Date, default: Date.now },
}, { collection: 'eventPayments' });

eventPaymentSchema.index({ userUid: 1, paymentStatus: 1 });
eventPaymentSchema.index(
  { razorpayPaymentId: 1 },
  { unique: true, partialFilterExpression: { razorpayPaymentId: { $type: 'string' } } }
);
eventPaymentSchema.index({ eventId: 1, paymentStatus: 1 });

module.exports = mongoose.model('EventPayment', eventPaymentSchema);
