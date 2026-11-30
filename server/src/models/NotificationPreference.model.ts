import mongoose, { Document, Schema, Types } from 'mongoose';

export interface INotificationPreference extends Document {
  userId: Types.ObjectId;
  emailEnabled: boolean;
  smsEnabled: boolean;
  inAppEnabled: boolean;
  matchNotifications: boolean;
  interestNotifications: boolean;
  membershipNotifications: boolean;
  marketingNotifications: boolean;
  securityAlertsEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationPreferenceSchema = new Schema<INotificationPreference>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    emailEnabled: { type: Boolean, default: true },
    smsEnabled: { type: Boolean, default: true },
    inAppEnabled: { type: Boolean, default: true },
    matchNotifications: { type: Boolean, default: true },
    interestNotifications: { type: Boolean, default: true },
    membershipNotifications: { type: Boolean, default: true },
    marketingNotifications: { type: Boolean, default: false },
    // Mandatory security alerts always remain enabled
    securityAlertsEnabled: { type: Boolean, default: true, immutable: true },
  },
  {
    timestamps: true,
    collection: 'notificationPreferences',
  },
);

export const NotificationPreference = mongoose.model<INotificationPreference>(
  'NotificationPreference',
  notificationPreferenceSchema,
);
