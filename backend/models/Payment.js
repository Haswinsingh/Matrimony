const mongoose = require('mongoose');

const receiptDataSchema = new mongoose.Schema({
  platformName:    String,
  receiptNumber:   String,
  matrimonyId:     String,
  memberName:      String,
  transactionId:   String,
  razorpayOrderId: String,
  amountInr:       Number,
  currency:        String,
  paymentDate:     String,
  status:          String,
}, { _id: false });

const paymentSchema = new mongoose.Schema({
  paymentId:                 { type: String, required: true, unique: true },
  orderId:                   { type: String, required: true },
  razorpayOrderId:           { type: String, required: true, unique: true },
  uid:                       { type: String, required: true },
  matrimonyId:               { type: String, default: null },
  memberName:                { type: String, required: true },
  purpose: {
    type: String,
    enum: ['MATRIMONY_PROFILE_REGISTRATION','REGISTRATION_FEE'],
    required: true
  },
  amountInr:                 { type: Number, required: true },
  amountPaise:               { type: Number, required: true },
  currency:                  { type: String, default: 'INR' },
  status: {
    type: String,
    enum: ['CREATED','PENDING','SUCCESS','FAILED','REFUNDED'],
    default: 'CREATED'
  },
  razorpayPaymentId:         { type: String, default: null },
  refundStatus:              { type: String, enum: ['NONE','PENDING','PROCESSED','FAILED'], default: 'NONE' },
  refundAmount:              { type: Number, default: null },
  refundReference:           { type: String, default: null },
  refundReason:              { type: String, default: null },
  razorpaySignatureVerified: { type: Boolean, default: false },
  webhookVerified:           { type: Boolean, default: false },
  webhookEventId:            { type: String, default: null },
  receiptNumber:             { type: String, default: null },
  receiptStoragePath:        { type: String, default: null },
  receiptData:               { type: receiptDataSchema, default: null },
  paymentMethod:             { type: String, default: null },
  failureReason:             { type: String, default: null },
  verifiedAt:                { type: Date, default: null },
  createdAt:                 { type: Date, default: Date.now },
  updatedAt:                 { type: Date, default: Date.now },
}, { collection: 'payments' });

paymentSchema.index({ uid: 1, status: 1 });
paymentSchema.index(
  { razorpayPaymentId: 1 },
  { unique: true, partialFilterExpression: { razorpayPaymentId: { $type: 'string' } } }
);

module.exports = mongoose.model('Payment', paymentSchema);
