import { AppError } from '../middleware/errorHandler';

export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';
export type AllowedDocMime = AllowedImageMime | 'application/pdf';

const IMAGE_MIMES: AllowedImageMime[] = ['image/jpeg', 'image/png', 'image/webp'];
const DOC_MIMES: AllowedDocMime[] = [...IMAGE_MIMES, 'application/pdf'];

function matchesSignature(buffer: Buffer, mime: string): boolean {
  if (buffer.length < 12) return false;

  switch (mime) {
    case 'image/jpeg':
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/png':
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case 'image/webp':
      return (
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'application/pdf':
      return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    default:
      return false;
  }
}

export function validateUploadedFileSignature(
  buffer: Buffer,
  mimeType: string,
  allowPdf = false,
): void {
  const allowedList: string[] = allowPdf ? DOC_MIMES : IMAGE_MIMES;
  if (!allowedList.includes(mimeType)) {
    throw new AppError(
      allowPdf
        ? 'Unsupported file type. Allowed: JPEG, PNG, WEBP, PDF.'
        : 'Unsupported image type. Allowed: JPEG, PNG, WEBP.',
      400,
    );
  }

  if (!matchesSignature(buffer, mimeType)) {
    throw new AppError('File signature does not match declared MIME type.', 400);
  }
}
