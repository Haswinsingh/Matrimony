import mongoose, { Document, Schema } from 'mongoose';
import type { Gender, UserRole } from '../types/domain';

export interface IRefreshTokenRecord {
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  revokedAt?: Date;
  createdAt: Date;
}

export interface IUser extends Document {
  matrimonyId: string;
  fullName: string;
  email: string;
  mobile: string;
  passwordHash: string;
  refreshTokenHashes: string[];
  refreshTokens: IRefreshTokenRecord[];
  role: UserRole;
  adminPermissions?: string[];
  gender: Gender;
  isEmailVerified: boolean;
  isMobileVerified: boolean;
  isActive: boolean;
  isSuspended: boolean;
  isDeleted: boolean;
  deletedAt?: Date;
  failedLoginAttempts: number;
  lockUntil?: Date;
  passwordChangedAt?: Date;
  registrationStep: number;
  registrationCompleted: boolean;
  deactivationRequestedAt?: Date;
  deactivationReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const refreshTokenSchema = new Schema<IRefreshTokenRecord>(
  {
    tokenHash: { type: String, required: true },
    familyId: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const userSchema = new Schema<IUser>(
  {
    matrimonyId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      match: [/^TM\d{4}\d{5,}$/, 'Invalid Matrimony ID format'],
    },
    fullName: {
      type: String,
      trim: true,
      minlength: 2,
      maxlength: 100,
      default: 'Member',
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    mobile: {
      type: String,
      required: [true, 'Mobile number is required'],
      unique: true,
      trim: true,
      match: [/^\+?[1-9]\d{7,14}$/, 'Please provide a valid mobile number'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    refreshTokenHashes: {
      type: [String],
      default: [],
      select: false,
    },
    refreshTokens: {
      type: [refreshTokenSchema],
      default: [],
      select: false,
    },
    role: {
      type: String,
      enum: ['USER', 'ADMIN', 'SUPER_ADMIN'],
      default: 'USER',
    },
    adminPermissions: {
      type: [String],
      default: [],
    },
    gender: {
      type: String,
      enum: ['MALE', 'FEMALE'],
      required: [true, 'Gender is required'],
    },
    isEmailVerified: { type: Boolean, default: false },
    isMobileVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    isSuspended: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
    passwordChangedAt: { type: Date, select: false },
    registrationStep: { type: Number, min: 1, max: 8, default: 1 },
    registrationCompleted: { type: Boolean, default: false },
    deactivationRequestedAt: { type: Date },
    deactivationReason: { type: String, trim: true, maxlength: 500 },
  },
  {
    timestamps: true,
    collection: 'users',
  },
);

userSchema.index({ role: 1, isActive: 1, isDeleted: 1 });
userSchema.index({ 'refreshTokens.tokenHash': 1 });

export const User = mongoose.model<IUser>('User', userSchema);
