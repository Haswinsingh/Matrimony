import mongoose, { Document, Schema, Types } from 'mongoose';

export type ReportReason =
  | 'FAKE_PROFILE'
  | 'INAPPROPRIATE_CONTENT'
  | 'HARASSMENT'
  | 'SCAM_OR_SOLICITATION'
  | 'OTHER';

export type ReportReviewStatus = 'PENDING' | 'REVIEWED' | 'DISMISSED' | 'ACTION_TAKEN';

export interface IProfileReport extends Document {
  reporterId: Types.ObjectId;
  reportedUserId: Types.ObjectId;
  reason: ReportReason;
  details?: string;
  status: ReportReviewStatus;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  resolutionNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const profileReportSchema = new Schema<IProfileReport>(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reportedUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reason: {
      type: String,
      enum: [
        'FAKE_PROFILE',
        'INAPPROPRIATE_CONTENT',
        'HARASSMENT',
        'SCAM_OR_SOLICITATION',
        'OTHER',
      ],
      required: true,
    },
    details: { type: String, trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ['PENDING', 'REVIEWED', 'DISMISSED', 'ACTION_TAKEN'],
      default: 'PENDING',
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    resolutionNotes: { type: String, trim: true, maxlength: 1000 },
  },
  {
    timestamps: true,
    collection: 'reports',
  },
);

export const ProfileReport = mongoose.model<IProfileReport>('ProfileReport', profileReportSchema);
