import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IPartnerPreferences extends Document {
  userId: Types.ObjectId;
  ageRange: {
    min: number;
    max: number;
  };
  heightRangeCm: {
    min: number;
    max: number;
  };
  maritalStatuses: Array<'NEVER_MARRIED' | 'DIVORCED' | 'WIDOWED' | 'AWAITING_DIVORCE'>;
  religions: string[];
  castes: string[];
  motherTongues: string[];
  educations: string[];
  occupations: string[];
  minAnnualIncomeInr: number;
  locations: string[];
  doshamPreference: 'ANY' | 'YES' | 'NO';
  createdAt: Date;
  updatedAt: Date;
}

const partnerPreferencesSchema = new Schema<IPartnerPreferences>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    ageRange: {
      min: { type: Number, min: 18, max: 90, default: 21 },
      max: {
        type: Number,
        min: 18,
        max: 90,
        default: 35,
        validate: {
          validator(this: IPartnerPreferences, value: number) {
            return value >= this.ageRange.min;
          },
          message: 'Maximum preferred age must be greater than or equal to minimum age',
        },
      },
    },
    heightRangeCm: {
      min: { type: Number, min: 120, max: 230, default: 150 },
      max: {
        type: Number,
        min: 120,
        max: 230,
        default: 190,
        validate: {
          validator(this: IPartnerPreferences, value: number) {
            return value >= this.heightRangeCm.min;
          },
          message: 'Maximum preferred height must be greater than or equal to minimum height',
        },
      },
    },
    maritalStatuses: {
      type: [String],
      enum: ['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'AWAITING_DIVORCE'],
      default: ['NEVER_MARRIED'],
    },
    religions: { type: [String], default: [] },
    castes: { type: [String], default: [] },
    motherTongues: { type: [String], default: ['Tamil'] },
    educations: { type: [String], default: [] },
    occupations: { type: [String], default: [] },
    minAnnualIncomeInr: { type: Number, min: 0, default: 0 },
    locations: { type: [String], default: [] },
    doshamPreference: {
      type: String,
      enum: ['ANY', 'YES', 'NO'],
      default: 'ANY',
    },
  },
  {
    timestamps: true,
    collection: 'partnerPreferences',
  },
);

export const PartnerPreferences = mongoose.model<IPartnerPreferences>(
  'PartnerPreferences',
  partnerPreferencesSchema,
);
