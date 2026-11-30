import mongoose, { Document, Schema, Types } from 'mongoose';
import type { MembershipTier } from '../types/domain';

export type PaymentStatus = 'CREATED' | 'CAPTURED' | 'FAILED' | 'REFUNDED';
export type PaymentActionType = 'NEW' | 'RENEWAL' | 'UPGRADE' | 'DOWNGRADE';

export interface IPayment extends Document {
  userId: Types.ObjectId;
  planId: Types.ObjectId;
  tier: MembershipTier;
  amountPaise: number;
  currency: 'INR';
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignatureVerified: boolean;
  status: PaymentStatus;
  actionType: PaymentActionType;
  failureReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: 'MembershipPlan', required: true },
    tier: {
      type: String,
      enum: ['FREE', 'BASIC', 'PREMIUM', 'PREMIUM_PLUS'],
      required: true,
    },
    amountPaise: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    razorpayOrderId: { type: String, required: true, unique: true, trim: true },
    razorpayPaymentId: { type: String, sparse: true, unique: true, trim: true },
    razorpaySignatureVerified: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['CREATED', 'CAPTURED', 'FAILED', 'REFUNDED'],
      default: 'CREATED',
      index: true,
    },
    actionType: {
      type: String,
      enum: ['NEW', 'RENEWAL', 'UPGRADE', 'DOWNGRADE'],
      default: 'NEW',
    },
    failureReason: { type: String, trim: true, maxlength: 500 },
  },
  {
    timestamps: true,
    collection: 'payments',
  },
);

paymentSchema.index({ userId: 1, createdAt: -1 });

// Preserve immutable transaction history (no deletion via ODM)
const blockDelete = function () {
  throw new Error('Payment records are immutable and cannot be deleted');
};
paymentSchema.pre('deleteOne', blockDelete);
paymentSchema.pre('deleteMany', blockDelete);
paymentSchema.pre('findOneAndDelete', blockDelete);

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
