import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpsError } from 'firebase-functions/v2/https';
import fs from 'node:fs';
import path from 'node:path';

const store = {
  users: new Map<string, Record<string, unknown>>(),
  admins: new Map<string, Record<string, unknown>>(),
  horoscopeDetails: new Map<string, Record<string, unknown>>(),
  contactRequests: new Array<Record<string, unknown>>(),
};

vi.mock('../config/firebase', () => ({
  FieldValue: { serverTimestamp: () => 'SERVER_TIMESTAMP' },
  Timestamp: { now: () => 'NOW' },
  adminDb: {
    collection: (col: string) => {
      if (col === 'contactRequests') {
        const filters: Array<{ field: string; val: unknown }> = [];
        const query = {
          where(field: string, _op: string, val: unknown) {
            filters.push({ field, val });
            return query;
          },
          limit() {
            return query;
          },
          async get() {
            const matched = store.contactRequests.filter((doc) =>
              filters.every((f) => doc[f.field] === f.val)
            );
            return { empty: matched.length === 0, docs: matched };
          },
        };
        return query;
      }
      const map =
        col === 'users'
          ? store.users
          : col === 'admins'
            ? store.admins
            : store.horoscopeDetails;
      return {
        doc: (id: string) => ({
          async get() {
            const data = map.get(id);
            return { exists: Boolean(data), data: () => data };
          },
        }),
      };
    },
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn({}),
  },
  adminStorage: {
    bucket: () => ({
      file: (filePath: string) => ({
        getSignedUrl: async (opts: { action: string; expires: number }) => [
          `https://storage.googleapis.com/signed-mock/${encodeURIComponent(filePath)}?action=${opts.action}&expires=${opts.expires}`,
        ],
      }),
    }),
  },
  adminAuth: {},
  adminMessaging: {},
}));

import { getHoroscopeAccessUrlHandler } from '../profiles/profileService';
import {
  assertOwnedMemberStoragePath,
  buildOwnedUploadPath,
  isDuplicateFileSignature,
  validateUploadFile,
} from '../../../frontend/src/lib/storageUpload';

describe('Stage 4 Firebase Storage Verification & Security', () => {
  beforeEach(() => {
    store.users.clear();
    store.admins.clear();
    store.horoscopeDetails.clear();
    store.contactRequests.length = 0;

    store.users.set('user-a', { uid: 'user-a', role: 'BRIDE', accountStatus: 'ACTIVE', blockedUids: [] });
    store.users.set('user-b', { uid: 'user-b', role: 'GROOM', accountStatus: 'ACTIVE', blockedUids: [] });
    store.users.set('user-suspended', {
      uid: 'user-suspended',
      role: 'GROOM',
      accountStatus: 'SUSPENDED',
      blockedUids: [],
    });
    store.admins.set('admin-1', { uid: 'admin-1', active: true, adminLevel: 'MODERATOR' });
    store.horoscopeDetails.set('user-a', {
      uid: 'user-a',
      horoscopeDocPath: 'horoscopes/user-a/jathagam-123.pdf',
      horoscopeDocUrl: null,
    });
  });

  it('validates MIME types and size limits for photos (5 MB) and horoscopes (10 MB)', () => {
    expect(
      validateUploadFile({ name: 'pic.jpg', type: 'image/jpeg', size: 4 * 1024 * 1024 } as File, 'MAIN_PHOTO')
    ).toBeNull();
    expect(
      validateUploadFile({ name: 'pic.webp', type: 'image/webp', size: 1024 } as File, 'ADDITIONAL_PHOTO')
    ).toBeNull();
    expect(
      validateUploadFile({ name: 'bad.gif', type: 'image/gif', size: 1024 } as File, 'MAIN_PHOTO')
    ).toMatch(/JPEG, PNG, or WebP/);
    expect(
      validateUploadFile({ name: 'big.png', type: 'image/png', size: 6 * 1024 * 1024 } as File, 'MAIN_PHOTO')
    ).toMatch(/5 MB/);

    expect(
      validateUploadFile(
        { name: 'jathagam.pdf', type: 'application/pdf', size: 9 * 1024 * 1024 } as File,
        'HOROSCOPE_DOC'
      )
    ).toBeNull();
    expect(
      validateUploadFile(
        { name: 'huge.pdf', type: 'application/pdf', size: 11 * 1024 * 1024 } as File,
        'HOROSCOPE_DOC'
      )
    ).toMatch(/10 MB/);
  });

  it('prevents cross-account path deletion/modification and avoids duplicate filenames', () => {
    expect(() => assertOwnedMemberStoragePath('user-a', 'profile-photos/user-a/main.jpg')).not.toThrow();
    expect(() => assertOwnedMemberStoragePath('user-a', 'horoscopes/user-a/doc.pdf')).not.toThrow();
    expect(() => assertOwnedMemberStoragePath('user-a', 'profile-photos/user-b/main.jpg')).toThrow(
      /another account/
    );
    expect(() => assertOwnedMemberStoragePath('user-a', 'profile-photos/user-a/../user-b/main.jpg')).toThrow(
      /Invalid storage path/
    );

    const p1 = buildOwnedUploadPath('user-a', { name: 'photo.jpg', type: 'image/jpeg' } as File, 'MAIN_PHOTO');
    const p2 = buildOwnedUploadPath('user-a', { name: 'photo.jpg', type: 'image/jpeg' } as File, 'MAIN_PHOTO');
    expect(p1).toMatch(/^profile-photos\/user-a\/main-/);
    expect(p1).not.toBe(p2);

    expect(
      isDuplicateFileSignature({ name: 'photo.jpg', size: 1024 }, [{ name: 'photo.jpg', size: 1024 }])
    ).toBe(true);
    expect(
      isDuplicateFileSignature({ name: 'photo2.jpg', size: 1024 }, [{ name: 'photo.jpg', size: 1024 }])
    ).toBe(false);
  });

  it('restricts signed horoscope URLs to owner, active admin, or accepted non-blocked peer', async () => {
    // Owner can access short-lived signed URL
    const ownerRes = await getHoroscopeAccessUrlHandler('user-a', 'BRIDE', { targetUid: 'user-a' });
    expect(ownerRes.expiresInSeconds).toBe(300);
    expect(ownerRes.signedUrl).toContain('horoscopes%2Fuser-a%2Fjathagam-123.pdf');

    // Unconnected peer user-b is denied
    await expect(
      getHoroscopeAccessUrlHandler('user-b', 'GROOM', { targetUid: 'user-a' })
    ).rejects.toThrowError(/accepted contact request/);

    // Suspended user is denied
    await expect(
      getHoroscopeAccessUrlHandler('user-suspended', 'GROOM', { targetUid: 'user-a' })
    ).rejects.toThrowError(HttpsError);

    // Accepted contact request unlocks signed URL
    store.contactRequests.push({
      senderUid: 'user-b',
      receiverUid: 'user-a',
      status: 'ACCEPTED',
    });
    const peerRes = await getHoroscopeAccessUrlHandler('user-b', 'GROOM', { targetUid: 'user-a' });
    expect(peerRes.signedUrl).toContain('signed-mock');

    // Blocked user is denied even if contact request existed
    store.users.set('user-a', {
      uid: 'user-a',
      role: 'BRIDE',
      accountStatus: 'ACTIVE',
      blockedUids: ['user-b'],
    });
    await expect(
      getHoroscopeAccessUrlHandler('user-b', 'GROOM', { targetUid: 'user-a' })
    ).rejects.toThrowError(/restricted/);

    // Active admin can access
    const adminRes = await getHoroscopeAccessUrlHandler('admin-1', 'ADMIN', { targetUid: 'user-a' });
    expect(adminRes.signedUrl).toContain('signed-mock');
  });

  it('verifies firebase/storage.rules enforces active user, ownership, size, MIME, and private horoscope reads', () => {
    const rulesPath = path.resolve(__dirname, '../../../firebase/storage.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');

    expect(rules).toContain('function isActiveUser()');
    expect(rules).toContain("accountStatus == 'ACTIVE'");
    expect(rules).toContain('request.resource.size <= 5 * 1024 * 1024');
    expect(rules).toContain("request.resource.contentType.matches('image/(jpeg|png|webp)')");
    expect(rules).toContain('request.resource.size <= 10 * 1024 * 1024');
    expect(rules).toContain("request.resource.contentType.matches('application/pdf|image/(jpeg|png|webp)')");
    expect(rules).toContain('match /horoscopes/{uid}/{fileName}');
    expect(rules).toContain('allow read: if (isOwner(uid) && isActiveUser()) || isAdmin();');
    expect(rules).toContain('match /receipts/{uid}/{fileName}');
    expect(rules).toContain('allow write: if false;');
  });
});
