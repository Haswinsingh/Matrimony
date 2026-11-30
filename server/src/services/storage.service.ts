import crypto from 'crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';

let isConfigured = false;

function ensureCloudinaryConfigured(): void {
  if (isConfigured) return;

  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new AppError('Cloud storage credentials are not configured', 503);
  }

  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  isConfigured = true;
}

export interface StoredMediaResult {
  url: string;
  publicId: string;
}

export async function uploadBufferToCloudinary(
  buffer: Buffer,
  folder: string,
  resourceType: 'image' | 'raw' | 'auto' = 'image',
): Promise<StoredMediaResult> {
  if (env.NODE_ENV === 'test') {
    const id = crypto.randomBytes(6).toString('hex');
    return {
      url: `https://res.cloudinary.com/test-cloud/${resourceType}/upload/${folder}/${id}`,
      publicId: `${folder}/${id}`,
    };
  }

  ensureCloudinaryConfigured();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
        ...(resourceType === 'image'
          ? { transformation: [{ quality: 'auto', fetch_format: 'auto', width: 1200, crop: 'limit' }] }
          : {}),
      },
      (error, result) => {
        if (error || !result) {
          reject(new AppError('Failed to upload file to cloud storage', 502));
          return;
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      },
    );

    stream.end(buffer);
  });
}

export async function deleteFromCloudinary(
  publicId: string,
  resourceType: 'image' | 'raw' = 'image',
): Promise<void> {
  if (env.NODE_ENV === 'test') {
    return;
  }

  ensureCloudinaryConfigured();
  await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}

export function getSignedAssetUrl(
  publicId: string,
  resourceType: 'image' | 'raw' = 'image',
): string {
  if (env.NODE_ENV === 'test') {
    return `https://res.cloudinary.com/test-cloud/${resourceType}/authenticated/signed/${publicId}?sig=test`;
  }

  ensureCloudinaryConfigured();
  return cloudinary.url(publicId, {
    resource_type: resourceType,
    type: 'authenticated',
    sign_url: true,
    secure: true,
    expires_at: Math.floor(Date.now() / 1000) + 300, // 5-minute signed URL
  });
}
