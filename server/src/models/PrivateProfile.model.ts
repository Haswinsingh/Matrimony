import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IPrivateProfile extends Document {
  userId: Types.ObjectId;
  primaryEmail: string;
  primaryMobile: string;
  alternateMobile?: string;
  whatsappNumber?: string;
  residentialAddress?: string;
  parentContactName?: string;
  parentContactNumber?: string;
  identityVerification?: {
    documentType: 'AADHAAR' | 'PASSPORT' | 'DRIVING_LICENSE' | 'VOTER_ID';
    lastFourDigits: string;
    verifiedAt?: Date;
    verifiedBy?: Types.ObjectId;
  };
  adminNotes?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const privateProfileSchema = new Schema<IPrivateProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    primaryEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    primaryMobile: {
      type: String,
      required: true,
      trim: true,
    },
    alternateMobile: { type: String, trim: true },
    whatsappNumber: { type: String, trim: true },
    residentialAddress: { type: String, trim: true, maxlength: 500 },
    parentContactName: { type: String, trim: true, maxlength: 100 },
    parentContactNumber: { type: String, trim: true },
    identityVerification: {
      documentType: {
        type: String,
        enum: ['AADHAAR', 'PASSPORT', 'DRIVING_LICENSE', 'VOTER_ID'],
      },
      lastFourDigits: {
        type: String,
        match: [/^\d{4}$/, 'Only last 4 digits may be stored'],
      },
      verifiedAt: { type: Date },
      verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    adminNotes: {
      type: String,
      select: false,
      maxlength: 2000,
    },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
  },
  {
    timestamps: true,
    collection: 'privateProfiles',
  },
);

export const PrivateProfile = mongoose.model<IPrivateProfile>(
  'PrivateProfile',
  privateProfileSchema,
);
