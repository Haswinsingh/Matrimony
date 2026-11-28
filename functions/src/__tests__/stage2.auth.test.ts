import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpsError } from 'firebase-functions/v2/https';

// In-memory store for deterministic unit testing of Stage 2 auth handlers
const store = {
  users: new Map<string, Record<string, unknown>>(),
  admins: new Map<string, Record<string, unknown>>(),
  profiles: new Map<string, Record<string, unknown>>(),
  auditLogs: new Map<string, Record<string, unknown>>(),
  authUsers: new Map<
    string,
    {
      uid: string;
      email?: string;
      phoneNumber?: string;
      emailVerified: boolean;
      disabled: boolean;
      customClaims?: Record<string, unknown>;
      revokedCount: number;
    }
  >(),
};

function makeDocRef(col: string, id: string) {
  const getMap = () => {
    if (col === 'users') return store.users;
    if (col === 'admins') return store.admins;
    if (col === 'profiles') return store.profiles;
    return store.auditLogs;
  };
  return {
    id,
    col,
    async get() {
      const data = getMap().get(id);
      return {
        exists: Boolean(data),
        data: () => data,
        ref: makeDocRef(col, id),
      };
    },
    async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
      const prev = opts?.merge ? getMap().get(id) ?? {} : {};
      getMap().set(id, { ...prev, ...data });
    },
    async update(data: Record<string, unknown>) {
      const prev = getMap().get(id);
      if (!prev) throw new Error(`Doc ${col}/${id} not found`);
      getMap().set(id, { ...prev, ...data });
    },
  };
}

vi.mock('../config/firebase', () => ({
  FieldValue: {
    serverTimestamp: () => 'SERVER_TIMESTAMP',
  },
  Timestamp: {
    now: () => 'NOW',
  },
  adminDb: {
    collection: (col: string) => ({
      doc: (id?: string) => makeDocRef(col, id ?? `auto-${store.auditLogs.size + 1}`),
    }),
    runTransaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        get: (ref: ReturnType<typeof makeDocRef>) => ref.get(),
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>, opts?: { merge?: boolean }) =>
          ref.set(data, opts),
        update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => ref.update(data),
      };
      return fn(tx);
    },
  },
  adminAuth: {
    getUser: async (uid: string) => {
      const user = store.authUsers.get(uid);
      if (!user) throw new Error('auth/user-not-found');
      return user;
    },
    setCustomUserClaims: async (uid: string, claims: Record<string, unknown>) => {
      const user = store.authUsers.get(uid);
      if (user) user.customClaims = claims;
    },
    revokeRefreshTokens: async (uid: string) => {
      const user = store.authUsers.get(uid);
      if (user) user.revokedCount += 1;
    },
    updateUser: async (uid: string, update: { disabled?: boolean }) => {
      const user = store.authUsers.get(uid);
      if (user && typeof update.disabled === 'boolean') {
        user.disabled = update.disabled;
      }
    },
  },
}));

import {
  getCurrentUserHandler,
  initializeMemberAccountHandler,
  normalizeIndianPhone,
  provisionAdminHandler,
  revokeAdminAccessHandler,
  updateAccountStatusHandler,
} from '../auth/authService';
import { requireActiveAdmin, requireAuth } from '../utils/errors';

describe('Stage 2 Authentication & Admin Authorization', () => {
  beforeEach(() => {
    store.users.clear();
    store.admins.clear();
    store.profiles.clear();
    store.auditLogs.clear();
    store.authUsers.clear();

    store.authUsers.set('user-bride-1', {
      uid: 'user-bride-1',
      email: 'bride@example.com',
      emailVerified: true,
      disabled: false,
      revokedCount: 0,
    });
    store.authUsers.set('user-super-admin', {
      uid: 'user-super-admin',
      email: 'super@example.com',
      emailVerified: true,
      disabled: false,
      customClaims: { role: 'ADMIN' },
      revokedCount: 0,
    });
    store.authUsers.set('user-mod-target', {
      uid: 'user-mod-target',
      email: 'mod@example.com',
      emailVerified: true,
      disabled: false,
      revokedCount: 0,
    });
  });

  it('normalizes valid Indian mobile numbers to +91 and rejects invalid ones', () => {
    expect(normalizeIndianPhone('9876543210')).toBe('+919876543210');
    expect(normalizeIndianPhone('+91 98765-43210')).toBe('+919876543210');
    expect(() => normalizeIndianPhone('1234567890')).toThrowError(HttpsError);
    expect(() => normalizeIndianPhone('98765')).toThrowError(HttpsError);
  });

  it('rejects ADMIN role during member registration', async () => {
    await expect(
      initializeMemberAccountHandler('user-bride-1', {
        role: 'ADMIN',
        displayName: 'Attempt Escalation',
      })
    ).rejects.toThrowError(/Administrator privileges cannot be self-assigned/);
  });

  it('initializes BRIDE member, sets custom claims, and blocks duplicate initialization', async () => {
    const res = await initializeMemberAccountHandler('user-bride-1', {
      role: 'BRIDE',
      displayName: 'Kaviya S',
      preferredLanguage: 'ta',
    });

    expect(res).toEqual({ uid: 'user-bride-1', role: 'BRIDE', accountStatus: 'ACTIVE' });
    expect(store.authUsers.get('user-bride-1')?.customClaims).toEqual({ role: 'BRIDE' });
    expect(store.users.get('user-bride-1')?.role).toBe('BRIDE');

    // Duplicate initialization same role -> already-exists
    await expect(
      initializeMemberAccountHandler('user-bride-1', {
        role: 'BRIDE',
        displayName: 'Kaviya S',
      })
    ).rejects.toThrowError(/already initialized/);

    // Conflicting role assignment -> failed-precondition
    await expect(
      initializeMemberAccountHandler('user-bride-1', {
        role: 'GROOM',
        displayName: 'Kaviya S',
      })
    ).rejects.toThrowError(/Conflicting role assignment/);
  });

  it('blocks suspended accounts on getCurrentUser and disables Auth user via updateAccountStatus', async () => {
    await initializeMemberAccountHandler('user-bride-1', {
      role: 'BRIDE',
      displayName: 'Kaviya S',
    });
    store.profiles.set('user-bride-1', {
      uid: 'user-bride-1',
      status: 'APPROVED',
      isDiscoverable: true,
    });

    const superAdminDoc = {
      uid: 'user-super-admin',
      email: 'super@example.com',
      displayName: 'Super Admin',
      adminLevel: 'SUPER_ADMIN' as const,
      active: true,
      createdBy: 'OPERATOR_CLI',
      createdAt: 'NOW',
      updatedAt: 'NOW',
    };

    await updateAccountStatusHandler('user-super-admin', superAdminDoc, {
      targetUid: 'user-bride-1',
      accountStatus: 'SUSPENDED',
      reason: 'Verification discrepancy found during audit.',
    });

    expect(store.authUsers.get('user-bride-1')?.disabled).toBe(true);
    expect(store.authUsers.get('user-bride-1')?.revokedCount).toBe(1);
    expect(store.profiles.get('user-bride-1')?.isDiscoverable).toBe(false);

    await expect(getCurrentUserHandler('user-bride-1', 'BRIDE')).rejects.toThrowError(/suspended/);
  });

  it('enforces dual verification (custom claim + active admins/{uid}) for admin authorization', async () => {
    // Missing auth
    expect(() =>
      requireAuth({
        auth: undefined,
        data: {},
        rawRequest: {} as never,
        acceptsStreaming: false,
      })
    ).toThrowError(HttpsError);

    // Non-admin claim rejected
    await expect(
      requireActiveAdmin({
        auth: { uid: 'user-bride-1', token: { role: 'BRIDE' } } as never,
        data: {},
        rawRequest: {} as never,
        acceptsStreaming: false,
      })
    ).rejects.toThrowError(/Administrator custom claim is required/);

    // Has ADMIN claim but no admins/{uid} doc -> rejected
    await expect(
      requireActiveAdmin({
        auth: { uid: 'user-super-admin', token: { role: 'ADMIN' } } as never,
        data: {},
        rawRequest: {} as never,
        acceptsStreaming: false,
      })
    ).rejects.toThrowError(/Administrator record does not exist/);

    // Inactive admin doc -> rejected
    store.admins.set('user-super-admin', {
      uid: 'user-super-admin',
      email: 'super@example.com',
      displayName: 'Super Admin',
      adminLevel: 'SUPER_ADMIN',
      active: false,
    });
    await expect(
      requireActiveAdmin({
        auth: { uid: 'user-super-admin', token: { role: 'ADMIN' } } as never,
        data: {},
        rawRequest: {} as never,
        acceptsStreaming: false,
      })
    ).rejects.toThrowError(/inactive/);

    // Active admin doc + ADMIN claim -> allowed
    store.admins.set('user-super-admin', {
      uid: 'user-super-admin',
      email: 'super@example.com',
      displayName: 'Super Admin',
      adminLevel: 'SUPER_ADMIN',
      active: true,
    });
    const verified = await requireActiveAdmin({
      auth: { uid: 'user-super-admin', token: { role: 'ADMIN' } } as never,
      data: {},
      rawRequest: {} as never,
      acceptsStreaming: false,
    });
    expect(verified.uid).toBe('user-super-admin');
  });

  it('requires SUPER_ADMIN to provision and revoke admins and prevents self-revocation', async () => {
    const moderatorDoc = {
      uid: 'user-mod',
      email: 'mod@example.com',
      displayName: 'Mod',
      adminLevel: 'MODERATOR' as const,
      active: true,
      createdBy: 'user-super-admin',
      createdAt: 'NOW',
      updatedAt: 'NOW',
    };
    const superAdminDoc = {
      uid: 'user-super-admin',
      email: 'super@example.com',
      displayName: 'Super Admin',
      adminLevel: 'SUPER_ADMIN' as const,
      active: true,
      createdBy: 'OPERATOR_CLI',
      createdAt: 'NOW',
      updatedAt: 'NOW',
    };

    // Moderator cannot provision admin
    await expect(
      provisionAdminHandler('user-mod', moderatorDoc, {
        targetUid: 'user-mod-target',
        email: 'mod@example.com',
        displayName: 'New Mod',
        adminLevel: 'MODERATOR',
      })
    ).rejects.toThrowError(/SUPER_ADMIN/);

    // Super admin provisions moderator
    const prov = await provisionAdminHandler('user-super-admin', superAdminDoc, {
      targetUid: 'user-mod-target',
      email: 'mod@example.com',
      displayName: 'New Mod',
      adminLevel: 'MODERATOR',
    });
    expect(prov.ok).toBe(true);
    expect(store.authUsers.get('user-mod-target')?.customClaims).toEqual({ role: 'ADMIN' });
    expect(store.admins.get('user-mod-target')?.active).toBe(true);

    // Super admin cannot revoke self
    await expect(
      revokeAdminAccessHandler('user-super-admin', superAdminDoc, {
        targetUid: 'user-super-admin',
        reason: 'Testing self-revocation block',
      })
    ).rejects.toThrowError(/cannot revoke their own access/);

    // Super admin revokes moderator
    await revokeAdminAccessHandler('user-super-admin', superAdminDoc, {
      targetUid: 'user-mod-target',
      reason: 'Role rotated cleanly',
    });
    expect(store.admins.get('user-mod-target')?.active).toBe(false);
    expect(store.authUsers.get('user-mod-target')?.customClaims).toEqual({});
  });
});
