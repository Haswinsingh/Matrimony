import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IBlock extends Document {
  blockerId: Types.ObjectId;
  blockedUserId: Types.ObjectId;
  createdAt: Date;
}

const blockSchema = new Schema<IBlock>(
  {
    blockerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    blockedUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'blocks',
  },
);

blockSchema.index({ blockerId: 1, blockedUserId: 1 }, { unique: true });

export const Block = mongoose.model<IBlock>('Block', blockSchema);
