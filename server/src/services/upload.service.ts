import { Types } from 'mongoose';
import { AppError } from '../middleware/errorHandler';
import { MediaFile, MediaFileCategory } from '../models';
import { validateUploadedFileSignature } from '../utils/fileSignature';
import {
  deleteFromCloudinary,
  getSignedAssetUrl,
  uploadBufferToCloudinary,
} from './storage.service';

export async function uploadMediaAsset(
  userId: string,
  file: Express.Multer.File,
  category: MediaFileCategory,
) {
  const allowPdf = category === 'HOROSCOPE_DOC' || category === 'VERIFICATION_EVIDENCE';
  validateUploadedFileSignature(file.buffer, file.mimetype, allowPdf);

  const isPrivate = category === 'HOROSCOPE_DOC' || category === 'VERIFICATION_EVIDENCE';
  const resourceType = file.mimetype === 'application/pdf' ? 'raw' : 'image';

  // Folder path is strictly server-generated from userId + category (prevents path traversal)
  const folder = `tamil-matrimony/${category.toLowerCase()}/${userId}`;
  const uploaded = await uploadBufferToCloudinary(file.buffer, folder, resourceType);

  const media = await MediaFile.create({
    userId: new Types.ObjectId(userId),
    publicId: uploaded.publicId,
    url: uploaded.url,
    category,
    mimeType: file.mimetype,
    sizeBytes: file.size,
    resourceType,
    isPrivate,
  });

  return {
    id: String(media._id),
    publicId: media.publicId,
    url: media.isPrivate ? undefined : media.url,
    category: media.category,
    mimeType: media.mimeType,
    sizeBytes: media.sizeBytes,
    isPrivate: media.isPrivate,
    createdAt: media.createdAt,
  };
}

export async function listUserMediaAssets(userId: string, category?: MediaFileCategory) {
  const query = category ? { userId, category } : { userId };
  const files = await MediaFile.find(query).sort({ createdAt: -1 }).lean();

  return files.map((f) => ({
    id: String(f._id),
    publicId: f.publicId,
    url: f.isPrivate ? undefined : f.url,
    category: f.category,
    mimeType: f.mimeType,
    sizeBytes: f.sizeBytes,
    isPrivate: f.isPrivate,
    createdAt: f.createdAt,
  }));
}

export async function getAuthorizedMediaAccessUrl(
  requesterId: string,
  requesterRole: string,
  mediaId: string,
) {
  const media = await MediaFile.findById(mediaId);
  if (!media) throw new AppError('File not found', 404);

  const isOwner = String(media.userId) === requesterId;
  const isAdmin = requesterRole === 'ADMIN' || requesterRole === 'SUPER_ADMIN';

  if (media.isPrivate && !isOwner && !isAdmin) {
    throw new AppError('Forbidden: unauthorized access to private document', 403);
  }

  return {
    id: String(media._id),
    accessUrl: media.isPrivate
      ? getSignedAssetUrl(media.publicId, media.resourceType)
      : media.url,
    isPrivate: media.isPrivate,
  };
}

export async function deleteMediaAsset(userId: string, mediaId: string) {
  const media = await MediaFile.findById(mediaId);
  if (!media) throw new AppError('File not found', 404);

  if (String(media.userId) !== userId) {
    throw new AppError('Forbidden: you can only delete your own files', 403);
  }

  await deleteFromCloudinary(media.publicId, media.resourceType);
  await MediaFile.deleteOne({ _id: media._id });
}
