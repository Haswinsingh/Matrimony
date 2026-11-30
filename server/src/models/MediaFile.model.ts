import mongoose, { Document, Schema, Types } from 'mongoose';

export type MediaFileCategory =
  | 'PROFILE_PHOTO'
  | 'GALLERY_PHOTO'
  | 'HOROSCOPE_DOC'
  | 'VERIFICATION_EVIDENCE';

export interface IMediaFile extends Document {
  userId: Types.ObjectId;
  publicId: string;
  url: string;
  category: MediaFileCategory;
  mimeType: string;
  sizeBytes: number;
  resourceType: 'image' | 'raw';
  isPrivate: boolean;
  createdAt: Date;
}

const mediaFileSchema = new Schema<IMediaFile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    publicId: { type: String, required: true, unique: true, trim: true },
    url: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['PROFILE_PHOTO', 'GALLERY_PHOTO', 'HOROSCOPE_DOC', 'VERIFICATION_EVIDENCE'],
      required: true,
    },
    mimeType: { type: String, required: true, trim: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    resourceType: { type: String, enum: ['image', 'raw'], default: 'image' },
    isPrivate: { type: Boolean, default: false },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'mediaFiles',
  },
);

mediaFileSchema.index({ userId: 1, category: 1, createdAt: -1 });

export const MediaFile = mongoose.model<IMediaFile>('MediaFile', mediaFileSchema);
