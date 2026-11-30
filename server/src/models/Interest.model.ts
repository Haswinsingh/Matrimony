import mongoose, { Document, Schema, Types } from 'mongoose';

export type InterestStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';

export interface IInterest extends Document {
  senderId: Types.ObjectId;
  receiverId: Types.ObjectId;
  status: InterestStatus;
  message?: string;
  respondedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const interestSchema = new Schema<IInterest>(
  {
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    receiverId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN'],
      default: 'PENDING',
    },
    message: { type: String, trim: true, maxlength: 300 },
    respondedAt: { type: Date },
  },
  {
    timestamps: true,
    collection: 'interests',
  },
);

interestSchema.index({ senderId: 1, status: 1, createdAt: -1 });
interestSchema.index({ receiverId: 1, status: 1, createdAt: -1 });
interestSchema.index(
  { senderId: 1, receiverId: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['PENDING', 'ACCEPTED'] } } },
);

export const Interest = mongoose.model<IInterest>('Interest', interestSchema);
