import mongoose, { Document, Schema } from 'mongoose';
import type { MembershipTier } from '../types/domain';

export interface IMembershipPlan extends Document {
  tier: MembershipTier;
  name: string;
  description: string;
  priceInr: number;
  pricePaise: number;
  durationDays: number;
  interactionLimit: number;
  features: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const membershipPlanSchema = new Schema<IMembershipPlan>(
  {
    tier: {
      type: String,
      enum: ['FREE', 'BASIC', 'PREMIUM', 'PREMIUM_PLUS'],
      required: true,
      unique: true,
    },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    priceInr: { type: Number, required: true, min: 0 },
    pricePaise: { type: Number, required: true, min: 0 },
    durationDays: { type: Number, required: true, min: 0 },
    interactionLimit: { type: Number, required: true, default: 10 },
    features: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    collection: 'membershipPlans',
  },
);

export const MembershipPlan = mongoose.model<IMembershipPlan>(
  'MembershipPlan',
  membershipPlanSchema,
);
