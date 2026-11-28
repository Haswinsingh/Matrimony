import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
  type UploadTask,
} from 'firebase/storage';
import { storage } from './firebase';

export type UploadKind = 'MAIN_PHOTO' | 'ADDITIONAL_PHOTO' | 'HOROSCOPE_DOC';

const PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const HOROSCOPE_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_HOROSCOPE_BYTES = 10 * 1024 * 1024;

export interface UploadedFileResult {
  /** Null for private HOROSCOPE_DOC so permanent public token URLs are never exposed. */
  downloadUrl: string | null;
  storagePath: string;
  fileName: string;
  fileSize: number;
}

export function validateUploadFile(file: File, kind: UploadKind): string | null {
  if (kind === 'HOROSCOPE_DOC') {
    if (!HOROSCOPE_MIME_TYPES.includes(file.type)) {
      return 'Horoscope file must be a PDF or JPEG/PNG/WebP image.';
    }
    if (file.size > MAX_HOROSCOPE_BYTES) {
      return 'Horoscope file must be 10 MB or smaller.';
    }
    return null;
  }

  if (!PHOTO_MIME_TYPES.includes(file.type)) {
    return 'Profile photos must be JPEG, PNG, or WebP images.';
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return 'Profile photo must be 5 MB or smaller.';
  }
  return null;
}

export function assertOwnedMemberStoragePath(uid: string, storagePath: string): void {
  if (!uid || !storagePath) {
    throw new Error('Missing owner UID or storage path.');
  }
  if (storagePath.includes('..') || storagePath.includes('\\')) {
    throw new Error('Invalid storage path.');
  }
  const allowedPrefixes = [`profile-photos/${uid}/`, `horoscopes/${uid}/`];
  if (!allowedPrefixes.some((prefix) => storagePath.startsWith(prefix))) {
    throw new Error('Access denied: cannot modify files belonging to another account.');
  }
}

export function isDuplicateFileSignature(
  file: Pick<File, 'name' | 'size'>,
  existing: Array<{ name: string; size?: number }>
): boolean {
  return existing.some(
    (item) =>
      item.name.toLowerCase() === file.name.toLowerCase() &&
      (item.size === undefined || item.size === file.size)
  );
}

function getSafeExtension(file: File): string {
  const parts = file.name.split('.');
  const ext = parts.length > 1 ? parts[parts.length - 1].toLowerCase().replace(/[^a-z0-9]/g, '') : '';
  if (ext) return ext;
  if (file.type === 'application/pdf') return 'pdf';
  if (file.type === 'image/png') return 'png';
  if (file.type === 'image/webp') return 'webp';
  return 'jpg';
}

function mapStorageError(err: unknown): string {
  if (!err || typeof err !== 'object') return 'File upload failed. Please retry.';
  const code = 'code' in err ? String((err as { code?: string }).code) : '';
  switch (code) {
    case 'storage/canceled':
      return 'Upload cancelled by user.';
    case 'storage/unauthorized':
      return 'Upload denied: your account is inactive or lacks permission for this folder.';
    case 'storage/retry-limit-exceeded':
      return 'Network interruption exceeded retry limit. Please check your connection and retry.';
    case 'storage/quota-exceeded':
      return 'Storage quota exceeded. Please contact support.';
    default:
      return err instanceof Error ? err.message : 'File upload failed. Please retry.';
  }
}

export function buildOwnedUploadPath(uid: string, file: File, kind: UploadKind): string {
  const ext = getSafeExtension(file);
  const stamp = Date.now();
  const suffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  const folder = kind === 'HOROSCOPE_DOC' ? 'horoscopes' : 'profile-photos';
  const prefix =
    kind === 'HOROSCOPE_DOC' ? 'jathagam' : kind === 'MAIN_PHOTO' ? 'main' : 'extra';
  return `${folder}/${uid}/${prefix}-${stamp}-${suffix}.${ext}`;
}

export async function uploadMemberFile(
  uid: string,
  file: File,
  kind: UploadKind,
  options?: {
    onProgress?: (percent: number) => void;
    signal?: AbortSignal;
  }
): Promise<UploadedFileResult> {
  if (!storage) {
    throw new Error('Firebase Storage is not configured.');
  }

  const validationError = validateUploadFile(file, kind);
  if (validationError) {
    throw new Error(validationError);
  }

  const storagePath = buildOwnedUploadPath(uid, file, kind);
  assertOwnedMemberStoragePath(uid, storagePath);

  const storageRef = ref(storage, storagePath);
  const task: UploadTask = uploadBytesResumable(storageRef, file, {
    contentType: file.type,
    customMetadata: { ownerUid: uid, uploadKind: kind },
  });

  const onAbort = () => {
    task.cancel();
  };

  if (options?.signal) {
    if (options.signal.aborted) {
      task.cancel();
      throw new Error('Upload cancelled by user.');
    }
    options.signal.addEventListener('abort', onAbort, { once: true });
  }

  try {
    await new Promise<void>((resolve, reject) => {
      task.on(
        'state_changed',
        (snap) => {
          if (snap.totalBytes > 0 && options?.onProgress) {
            options.onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
          }
        },
        (err) => reject(new Error(mapStorageError(err))),
        () => resolve()
      );
    });
  } finally {
    options?.signal?.removeEventListener('abort', onAbort);
  }

  // Never expose permanent public download URLs for private horoscope documents
  const downloadUrl =
    kind === 'HOROSCOPE_DOC' ? null : await getDownloadURL(task.snapshot.ref);

  return {
    downloadUrl,
    storagePath,
    fileName: file.name,
    fileSize: file.size,
  };
}

export async function deleteOwnedMemberFile(uid: string, storagePath: string): Promise<void> {
  assertOwnedMemberStoragePath(uid, storagePath);
  if (!storage) return;
  await deleteObject(ref(storage, storagePath));
}
