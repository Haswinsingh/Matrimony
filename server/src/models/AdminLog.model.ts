import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAdminLog extends Document {
  adminId: Types.ObjectId;
  action: string;
  targetType: 'USER' | 'PROFILE' | 'PAYMENT' | 'REPORT' | 'SYSTEM';
  targetId?: string;
  previousState?: Record<string, unknown>;
  newState?: Record<string, unknown>;
  reason?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}

const adminLogSchema = new Schema<IAdminLog>(
  {
    adminId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      index: true,
    },
    targetType: {
      type: String,
      enum: ['USER', 'PROFILE', 'PAYMENT', 'REPORT', 'SYSTEM'],
      required: true,
    },
    targetId: { type: String, trim: true },
    previousState: { type: Schema.Types.Mixed },
    newState: { type: Schema.Types.Mixed },
    reason: { type: String, trim: true, maxlength: 500 },
    details: { type: Schema.Types.Mixed },
    ipAddress: { type: String, trim: true },
    userAgent: { type: String, trim: true, maxlength: 500 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'adminLogs',
  },
);

adminLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

// Enforce audit log immutability at the ODM layer
const blockMutation = function () {
  throw new Error('AdminLog entries are immutable and cannot be modified or deleted');
};

adminLogSchema.pre('updateOne', blockMutation);
adminLogSchema.pre('updateMany', blockMutation);
adminLogSchema.pre('findOneAndUpdate', blockMutation);
adminLogSchema.pre('deleteOne', blockMutation);
adminLogSchema.pre('deleteMany', blockMutation);
adminLogSchema.pre('findOneAndDelete', blockMutation);

export const AdminLog = mongoose.model<IAdminLog>('AdminLog', adminLogSchema);
