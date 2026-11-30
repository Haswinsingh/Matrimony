import mongoose, { Document, Schema, Types } from 'mongoose';

export type RefundStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'PROCESSED';

export interface IRefund extends Document {
  paymentId: Types.ObjectId;
  userId: Types.ObjectId;
  amountPaise: number;
  reason: string;
  status: RefundStatus;
  razorpayRefundId?: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  resolutionNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const refundSchema = new Schema<IRefund>(
  {
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amountPaise: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ['REQUESTED', 'APPROVED', 'REJECTED', 'PROCESSED'],
      default: 'REQUESTED',
      index: true,
    },
    razorpayRefundId: { type: String, trim: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    resolutionNotes: { type: String, trim: true, maxlength: 500 },
  },
  {
    timestamps: true,
    collection: 'refunds',
  },
);

export const Refund = mongoose.model<IRefund>('Refund', refundSchema);
