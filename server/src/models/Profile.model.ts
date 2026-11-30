import mongoose, { Document, Schema, Types } from 'mongoose';
import type { Gender, MembershipTier, ProfileApprovalStatus } from '../types/domain';

export interface IProfilePhoto {
  url: string;
  publicId: string;
  isPrimary: boolean;
  isApproved: boolean;
}

export interface IProfile extends Document {
  userId: Types.ObjectId;
  matrimonyId: string;
  gender: Gender;
  fullName: string;
  dateOfBirth?: Date;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  physicalStatus?: 'NORMAL' | 'DIFFERENTLY_ABLED';
  maritalStatus?: 'NEVER_MARRIED' | 'DIVORCED' | 'WIDOWED' | 'AWAITING_DIVORCE';
  religion?: string;
  caste?: string;
  subCaste?: string;
  motherTongue: string;
  nativePlace?: string;
  nativeDistrict?: string;
  currentLocation: {
    city?: string;
    district?: string;
    state?: string;
    country: string;
  };
  educationLevel?: string;
  education?: string;
  college?: string;
  occupation?: string;
  company?: string;
  annualIncomeInr: number;
  workLocation?: string;
  familyDetails: {
    fatherName?: string;
    fatherOccupation?: string;
    motherName?: string;
    motherOccupation?: string;
    brothersCount?: number;
    sistersCount?: number;
    siblings?: string;
    familyType?: 'NUCLEAR' | 'JOINT';
    familyStatus?: 'MIDDLE_CLASS' | 'UPPER_MIDDLE' | 'AFFLUENT';
    familyDescription?: string;
  };
  aboutMe?: string;
  photos: IProfilePhoto[];
  privacySettings: {
    showPhotosToAll: boolean;
    showHoroscopeToAll: boolean;
    profileVisibility: 'PUBLIC' | 'MEMBERS_ONLY' | 'HIDDEN';
    contactVisibility: 'MUTUAL_ACCEPT_ONLY' | 'HIDDEN';
    discoverableInSearch: boolean;
  };
  termsAccepted: boolean;
  termsAcceptedAt?: Date;
  submittedAt?: Date;
  approvalStatus: ProfileApprovalStatus;
  isVerified: boolean;
  membershipTier: MembershipTier;
  profileCompletion: number;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const profileSchema = new Schema<IProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    matrimonyId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    gender: {
      type: String,
      enum: ['MALE', 'FEMALE'],
      required: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    dateOfBirth: { type: Date },
    age: {
      type: Number,
      min: [18, 'Minimum age is 18'],
      max: [90, 'Maximum age is 90'],
    },
    heightCm: {
      type: Number,
      min: [120, 'Height must be at least 120 cm'],
      max: [230, 'Height must not exceed 230 cm'],
    },
    weightKg: {
      type: Number,
      min: [30, 'Weight must be at least 30 kg'],
      max: [200, 'Weight must not exceed 200 kg'],
    },
    physicalStatus: {
      type: String,
      enum: ['NORMAL', 'DIFFERENTLY_ABLED'],
      default: 'NORMAL',
    },
    maritalStatus: {
      type: String,
      enum: ['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'AWAITING_DIVORCE'],
    },
    religion: { type: String, trim: true },
    caste: { type: String, trim: true },
    subCaste: { type: String, trim: true },
    motherTongue: { type: String, trim: true, default: 'Tamil' },
    nativePlace: { type: String, trim: true },
    nativeDistrict: { type: String, trim: true },
    currentLocation: {
      city: { type: String, trim: true },
      district: { type: String, trim: true },
      state: { type: String, trim: true },
      country: { type: String, trim: true, default: 'India' },
    },
    educationLevel: { type: String, trim: true },
    education: { type: String, trim: true },
    college: { type: String, trim: true },
    occupation: { type: String, trim: true },
    company: { type: String, trim: true },
    annualIncomeInr: { type: Number, min: 0, default: 0 },
    workLocation: { type: String, trim: true },
    familyDetails: {
      fatherName: { type: String, trim: true, maxlength: 100 },
      fatherOccupation: { type: String, trim: true, maxlength: 100 },
      motherName: { type: String, trim: true, maxlength: 100 },
      motherOccupation: { type: String, trim: true, maxlength: 100 },
      brothersCount: { type: Number, min: 0, max: 20, default: 0 },
      sistersCount: { type: Number, min: 0, max: 20, default: 0 },
      siblings: { type: String, trim: true },
      familyType: { type: String, enum: ['NUCLEAR', 'JOINT'] },
      familyStatus: { type: String, enum: ['MIDDLE_CLASS', 'UPPER_MIDDLE', 'AFFLUENT'] },
      familyDescription: { type: String, trim: true, maxlength: 1000 },
    },
    aboutMe: { type: String, trim: true, maxlength: 1000 },
    photos: [
      {
        url: { type: String, required: true },
        publicId: { type: String, required: true },
        isPrimary: { type: Boolean, default: false },
        isApproved: { type: Boolean, default: false },
      },
    ],
    privacySettings: {
      showPhotosToAll: { type: Boolean, default: true },
      showHoroscopeToAll: { type: Boolean, default: false },
      profileVisibility: {
        type: String,
        enum: ['PUBLIC', 'MEMBERS_ONLY', 'HIDDEN'],
        default: 'MEMBERS_ONLY',
      },
      contactVisibility: {
        type: String,
        enum: ['MUTUAL_ACCEPT_ONLY', 'HIDDEN'],
        default: 'MUTUAL_ACCEPT_ONLY',
      },
      discoverableInSearch: { type: Boolean, default: true },
    },
    termsAccepted: { type: Boolean, default: false },
    termsAcceptedAt: { type: Date },
    submittedAt: { type: Date },
    approvalStatus: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'],
      default: 'PENDING',
    },
    isVerified: { type: Boolean, default: false },
    membershipTier: {
      type: String,
      enum: ['FREE', 'BASIC', 'PREMIUM', 'PREMIUM_PLUS'],
      default: 'FREE',
    },
    profileCompletion: { type: Number, min: 0, max: 100, default: 20 },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
  },
  {
    timestamps: true,
    collection: 'profiles',
  },
);

// Optimized partner search indexes
profileSchema.index({ gender: 1, approvalStatus: 1, isDeleted: 1, age: 1 });
profileSchema.index({ religion: 1, caste: 1, motherTongue: 1 });
profileSchema.index({ 'currentLocation.state': 1, 'currentLocation.city': 1 });
profileSchema.index({ maritalStatus: 1, heightCm: 1, annualIncomeInr: 1 });
profileSchema.index({ membershipTier: 1, createdAt: -1 });

export const Profile = mongoose.model<IProfile>('Profile', profileSchema);
