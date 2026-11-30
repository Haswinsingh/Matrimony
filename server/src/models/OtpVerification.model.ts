import mongoose, { Document, Schema, Types } from 'mongoose';

export type OtpPurpose = 'EMAIL_VERIFY' | 'MOBILE_VERIFY' | 'PASSWORD_RESET';
export type OtpChannel = 'EMAIL' | 'MOBILE';

export interface IOtpVerification extends Document {
  userId: Types.ObjectId;
  purpose: OtpPurpose;
  channel: OtpChannel;
  target: string;
  otpHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  consumedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const otpVerificationSchema = new Schema<IOtpVerification>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ['EMAIL_VERIFY', 'MOBILE_VERIFY', 'PASSWORD_RESET'],
      required: true,
    },
    channel: {
      type: String,
      enum: ['EMAIL', 'MOBILE'],
      required: true,
    },
    target: {
      type: String,
      required: true,
      trim: true,
    },
    otpHash: {
      type: String,
      required: true,
      select: false,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    maxAttempts: {
      type: Number,
      default: 5,
      min: 1,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 },
    },
    consumedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    collection: 'otpVerifications',
  },
);

otpVerificationSchema.index({ userId: 1, purpose: 1, createdAt: -1 });

export const OtpVerification = mongoose.model<IOtpVerification>(
  'OtpVerification',
  otpVerificationSchema,
);
