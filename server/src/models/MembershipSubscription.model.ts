import mongoose, { Document, Schema, Types } from 'mongoose';
import type { MembershipTier } from '../types/domain';

export type SubscriptionStatus = 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'UPGRADED';

export interface IMembershipSubscription extends Document {
  userId: Types.ObjectId;
  planId: Types.ObjectId;
  tier: MembershipTier;
  status: SubscriptionStatus;
  startDate: Date;
  endDate?: Date;
  autoRenew: boolean;
  paymentId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const membershipSubscriptionSchema = new Schema<IMembershipSubscription>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: 'MembershipPlan', required: true },
    tier: {
      type: String,
      enum: ['FREE', 'BASIC', 'PREMIUM', 'PREMIUM_PLUS'],
      required: true,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'EXPIRED', 'CANCELLED', 'UPGRADED'],
      default: 'ACTIVE',
      index: true,
    },
    startDate: { type: Date, required: true, default: Date.now },
    endDate: { type: Date },
    autoRenew: { type: Boolean, default: false },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment' },
  },
  {
    timestamps: true,
    collection: 'subscriptions',
  },
);

membershipSubscriptionSchema.index({ userId: 1, status: 1, endDate: -1 });

export const MembershipSubscription = mongoose.model<IMembershipSubscription>(
  'MembershipSubscription',
  membershipSubscriptionSchema,
);
