import mongoose, { Document, Schema, Types } from 'mongoose';

export type NotificationType =
  | 'NEW_REGISTRATION'
  | 'PROFILE_APPROVED'
  | 'PROFILE_REJECTED'
  | 'CORRECTION_REQUESTED'
  | 'INTEREST_RECEIVED'
  | 'INTEREST_ACCEPTED'
  | 'INTEREST_REJECTED'
  | 'INTEREST_WITHDRAWN'
  | 'SHORTLIST_ADDED'
  | 'NEW_MATCH'
  | 'MEMBERSHIP_ACTIVATED'
  | 'PAYMENT_SUCCESS'
  | 'PAYMENT_FAILURE'
  | 'MEMBERSHIP_EXPIRY'
  | 'ADMIN_ANNOUNCEMENT'
  | 'SYSTEM';

export type NotificationCategory = 'MATCH' | 'INTEREST' | 'MEMBERSHIP' | 'ACCOUNT' | 'ADMIN';

export interface INotification extends Document {
  userId: Types.ObjectId;
  type: NotificationType;
  category: NotificationCategory;
  title: string;
  message: string;
  relatedUserId?: Types.ObjectId;
  dedupeKey?: string;
  isRead: boolean;
  deliveryStatus: {
    email: 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';
    sms: 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';
  };
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: [
        'NEW_REGISTRATION',
        'PROFILE_APPROVED',
        'PROFILE_REJECTED',
        'CORRECTION_REQUESTED',
        'INTEREST_RECEIVED',
        'INTEREST_ACCEPTED',
        'INTEREST_REJECTED',
        'INTEREST_WITHDRAWN',
        'SHORTLIST_ADDED',
        'NEW_MATCH',
        'MEMBERSHIP_ACTIVATED',
        'PAYMENT_SUCCESS',
        'PAYMENT_FAILURE',
        'MEMBERSHIP_EXPIRY',
        'ADMIN_ANNOUNCEMENT',
        'SYSTEM',
      ],
      required: true,
    },
    category: {
      type: String,
      enum: ['MATCH', 'INTEREST', 'MEMBERSHIP', 'ACCOUNT', 'ADMIN'],
      default: 'ACCOUNT',
    },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    relatedUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    dedupeKey: { type: String, sparse: true, trim: true },
    isRead: { type: Boolean, default: false, index: true },
    deliveryStatus: {
      email: {
        type: String,
        enum: ['PENDING', 'SENT', 'FAILED', 'SKIPPED'],
        default: 'SKIPPED',
      },
      sms: {
        type: String,
        enum: ['PENDING', 'SENT', 'FAILED', 'SKIPPED'],
        default: 'SKIPPED',
      },
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'notifications',
  },
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index(
  { userId: 1, dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } },
);

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
