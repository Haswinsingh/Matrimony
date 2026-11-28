import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpsError } from 'firebase-functions/v2/https';

const store = {
  users: new Map<string, Record<string, unknown>>(),
  admins: new Map<string, Record<string, unknown>>(),
  profiles: new Map<string, Record<string, unknown>>(),
  profilePrivate: new Map<string, Record<string, unknown>>(),
  partnerPreferences: new Map<string, Record<string, unknown>>(),
  horoscopeDetails: new Map<string, Record<string, unknown>>(),
  payments: new Map<string, Record<string, unknown>>(),
  reports: new Map<string, Record<string, unknown>>(),
  notifications: new Map<string, Record<string, unknown>>(),
  auditLogs: new Map<string, Record<string, unknown>>(),
  authUsers: new Map<string, { uid: string; disabled: boolean; revoked: number }>(),
};

function getMap(col: string) {
  switch (col) {
    case 'users':
      return store.users;
    case 'admins':
      return store.admins;
    case 'profiles':
      return store.profiles;
    case 'profilePrivate':
      return store.profilePrivate;
    case 'partnerPreferences':
      return store.partnerPreferences;
    case 'horoscopeDetails':
      return store.horoscopeDetails;
    case 'payments':
      return store.payments;
    case 'reports':
      return store.reports;
    case 'notifications':
      return store.notifications;
    default:
      return store.auditLogs;
  }
}

function makeDocRef(col: string, id: string) {
  return {
    id,
    col,
    async get() {
      const data = getMap(col).get(id);
      return { exists: Boolean(data), data: () => data, ref: makeDocRef(col, id) };
    },
    async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
      const map = getMap(col);
      const prev = opts?.merge ? map.get(id) ?? {} : {};
      map.set(id, { ...prev, ...data });
    },
    async update(data: Record<string, unknown>) {
      const map = getMap(col);
      const prev = map.get(id);
      if (!prev) throw new Error(`Doc ${col}/${id} not found`);
      map.set(id, { ...prev, ...data });
    },
  };
}

function makeQuery(col: string) {
  const filters: Array<{ field: string; op: string; val: unknown }> = [];
  const q = {
    where(field: string, op: string, val: unknown) {
      filters.push({ field, op, val });
      return q;
    },
    orderBy() {
      return q;
    },
    limit() {
      return q;
    },
    async get() {
      const all = Array.from(getMap(col).values());
      const matched = all.filter((doc) =>
        filters.every((f) => {
          if (f.op === '==') return doc[f.field] === f.val;
          if (f.op === 'in' && Array.isArray(f.val)) return f.val.includes(doc[f.field]);
          return true;
        })
      );
      return {
        empty: matched.length === 0,
        docs: matched.map((d) => ({ data: () => d })),
      };
    },
  };
  return q;
}

vi.mock('../config/firebase', () => ({
  FieldValue: { serverTimestamp: () => 'SERVER_TIMESTAMP' },
  Timestamp: { now: () => 'NOW' },
  adminDb: {
    collection: (col: string) => ({
      ...makeQuery(col),
      doc: (id?: string) => makeDocRef(col, id ?? `auto-${getMap(col).size + 1}`),
    }),
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const tx = {
        get: (ref: ReturnType<typeof makeDocRef>) => ref.get(),
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>, opts?: { merge?: boolean }) =>
          ref.set(data, opts),
        update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) =>
          ref.update(data),
      };
      return fn(tx);
    },
  },
  adminAuth: {
    updateUser: async (uid: string, opts: { disabled?: boolean }) => {
      const u = store.authUsers.get(uid);
      if (u && typeof opts.disabled === 'boolean') u.disabled = opts.disabled;
    },
    revokeRefreshTokens: async (uid: string) => {
      const u = store.authUsers.get(uid);
      if (u) u.revoked += 1;
    },
  },
  adminStorage: {
    bucket: () => ({
      file: () => ({
        getSignedUrl: async () => ['https://signed.example/doc.pdf'],
      }),
    }),
  },
  adminMessaging: {},
}));

import {
  approveProfileHandler,
  getAdminDashboardStatsHandler,
  getAdminMembersHandler,
  rejectProfileHandler,
  updateComplaintStatusHandler,
} from '../admin/adminService';
import { submitRegistrationHandler } from '../profiles/profileService';
import { updateAccountStatusHandler } from '../auth/authService';
import { requireActiveAdmin } from '../utils/errors';

const adminDoc = {
  uid: 'admin-1',
  email: 'admin@example.com',
  displayName: 'Moderator One',
  adminLevel: 'MODERATOR' as const,
  active: true,
  createdBy: 'OPERATOR_CLI',
  createdAt: 'NOW',
  updatedAt: 'NOW',
};

const fullResubmitPayload = {
  step1: {
    memberRole: 'BRIDE',
    fullName: 'Kaviya S',
    gender: 'FEMALE',
    dob: '1998-06-15',
    heightCm: 162,
    religion: 'Hindu',
    community: 'Tamil',
    caste: 'Vellalar',
    maritalStatus: 'NEVER_MARRIED',
    nativePlace: 'Pollachi',
    nativeDistrict: 'Coimbatore',
    currentLocation: 'Chennai',
    mobileNumber: '9876543210',
    email: 'kaviya@example.com',
  },
  step2: {
    qualification: 'M.E.',
    educationLevel: 'MASTERS',
    institution: 'Anna University',
    occupation: 'Software Engineer',
    company: 'Zoho',
    monthlySalaryInr: 100000,
    annualSalaryInr: 1200000,
    workLocation: 'Chennai',
  },
  step3: {
    fatherName: 'Sundaram',
    fatherOccupation: 'Engineer',
    motherName: 'Meena',
    motherOccupation: 'Homemaker',
    brothersCount: 0,
    brothersMarried: 0,
    sistersCount: 0,
    sistersMarried: 0,
    familyBackground: 'Traditional',
    familyAddress: '42 Anna Nagar, Chennai',
  },
  step4: {
    rasi: 'Rishabam',
    nakshatra: 'Rohini',
    lagnam: 'Simmam',
    gothram: 'Bharadwaj',
    birthDate: '1998-06-15',
    birthTime: '06:30',
    birthPlace: 'Coimbatore',
  },
  step5: {
    mainPhotoUrl: 'https://storage.example/photo.jpg',
    additionalPhotoUrls: [],
  },
  step6: {
    ageMin: 26,
    ageMax: 32,
    heightMinCm: 170,
    heightMaxCm: 185,
    preferredEducation: 'Graduate',
    preferredOccupation: 'Engineer',
    minAnnualSalaryInr: 1000000,
    preferredLocation: 'Chennai',
    familyPreferences: 'Respectful family',
  },
};

describe('Stage 6 Admin Approval, Rejection, Moderation & Audit Logs', () => {
  beforeEach(() => {
    Object.values(store).forEach((m) => m.clear());

    store.admins.set('admin-1', adminDoc);
    store.authUsers.set('uid-bride', { uid: 'uid-bride', disabled: false, revoked: 0 });
    store.users.set('uid-bride', {
      uid: 'uid-bride',
      role: 'BRIDE',
      displayName: 'Kaviya S',
      accountStatus: 'ACTIVE',
      blockedUids: [],
    });
    store.profiles.set('uid-bride', {
      uid: 'uid-bride',
      matrimonyId: 'TM202600001',
      role: 'BRIDE',
      gender: 'FEMALE',
      fullName: 'Kaviya S',
      age: 28,
      qualification: 'M.E.',
      occupation: 'Software Engineer',
      nativeDistrict: 'Coimbatore',
      rasi: 'Rishabam',
      nakshatra: 'Rohini',
      mainPhotoUrl: 'https://storage.example/photo.jpg',
      status: 'PENDING_APPROVAL',
      paymentStatus: 'PAID',
      isDiscoverable: false,
      isVerified: false,
    });
    store.profilePrivate.set('uid-bride', {
      uid: 'uid-bride',
      mobileNumber: '9876543210',
      contactVisibility: 'ON_REQUEST',
    });
    store.payments.set('order_001', {
      razorpayOrderId: 'order_001',
      uid: 'uid-bride',
      amountInr: 100,
      amountPaise: 10000,
      currency: 'INR',
      status: 'SUCCESS',
      razorpaySignatureVerified: true,
      webhookVerified: false,
    });
  });

  it('enforces admin role verification and prevents self-approval', async () => {
    await expect(
      requireActiveAdmin({
        auth: { uid: 'uid-bride', token: { role: 'BRIDE' } } as never,
        data: {},
        rawRequest: {} as never,
        acceptsStreaming: false,
      })
    ).rejects.toThrowError(/Administrator custom claim/);

    await expect(
      approveProfileHandler('admin-1', adminDoc, { targetUid: 'admin-1' })
    ).rejects.toThrowError(/cannot approve their own profile/);
  });

  it('blocks approval without independently verified captured payment', async () => {
    store.payments.set('order_001', {
      razorpayOrderId: 'order_001',
      uid: 'uid-bride',
      amountInr: 100,
      amountPaise: 10000,
      currency: 'INR',
      status: 'PENDING',
      razorpaySignatureVerified: false,
      webhookVerified: false,
    });

    await expect(
      approveProfileHandler('admin-1', adminDoc, { targetUid: 'uid-bride' })
    ).rejects.toThrowError(/independently verified and captured payment/);
  });

  it('approves paid profile, sets isDiscoverable per consent, notifies user, and writes audit log', async () => {
    const res = await approveProfileHandler('admin-1', adminDoc, { targetUid: 'uid-bride' });
    expect(res.status).toBe('APPROVED');
    expect(store.profiles.get('uid-bride')?.isDiscoverable).toBe(true);
    expect(store.profiles.get('uid-bride')?.isVerified).toBe(true);
    expect(store.notifications.size).toBe(1);
    expect(store.auditLogs.size).toBe(1);

    // Discoverability respects HIDDEN consent even when approved
    store.profiles.set('uid-bride', {
      ...(store.profiles.get('uid-bride') ?? {}),
      status: 'PENDING_APPROVAL',
      isDiscoverable: false,
    });
    store.profilePrivate.set('uid-bride', {
      uid: 'uid-bride',
      mobileNumber: '9876543210',
      contactVisibility: 'HIDDEN',
    });
    await approveProfileHandler('admin-1', adminDoc, { targetUid: 'uid-bride' });
    expect(store.profiles.get('uid-bride')?.isDiscoverable).toBe(false);
  });

  it('requires mandatory rejection reason, preserves paymentStatus, and allows paid resubmission', async () => {
    await expect(
      rejectProfileHandler('admin-1', adminDoc, { targetUid: 'uid-bride', reason: 'no' })
    ).rejects.toThrowError(/mandatory/);

    const rej = await rejectProfileHandler('admin-1', adminDoc, {
      targetUid: 'uid-bride',
      reason: 'Please upload a clearer portrait photo.',
    });
    expect(rej.status).toBe('REJECTED');
    expect(store.profiles.get('uid-bride')?.paymentStatus).toBe('PAID');
    expect(store.profiles.get('uid-bride')?.matrimonyId).toBe('TM202600001');
    expect(store.profiles.get('uid-bride')?.isDiscoverable).toBe(false);

    // Resubmitting a rejected & paid profile moves cleanly back to PENDING_APPROVAL
    const resub = await submitRegistrationHandler('uid-bride', fullResubmitPayload);
    expect(resub.status).toBe('PENDING_APPROVAL');
    expect(resub.matrimonyId).toBe('TM202600001');
  });

  it('supports suspension, reactivation, authorized phone lookup, dashboard metrics, and complaint suspension', async () => {
    const membersByPhone = await getAdminMembersHandler({ phoneLookup: '9876543210' });
    expect(membersByPhone.totalCount).toBe(1);
    expect(membersByPhone.items[0].matrimonyId).toBe('TM202600001');

    // Suspend
    await updateAccountStatusHandler('admin-1', adminDoc, {
      targetUid: 'uid-bride',
      accountStatus: 'SUSPENDED',
      reason: 'Suspended during verification audit.',
    });
    expect(store.users.get('uid-bride')?.accountStatus).toBe('SUSPENDED');
    expect(store.profiles.get('uid-bride')?.isDiscoverable).toBe(false);
    expect(store.authUsers.get('uid-bride')?.disabled).toBe(true);

    // Reactivate
    await updateAccountStatusHandler('admin-1', adminDoc, {
      targetUid: 'uid-bride',
      accountStatus: 'ACTIVE',
      reason: 'Re-verified identity documents.',
    });
    expect(store.users.get('uid-bride')?.accountStatus).toBe('ACTIVE');
    expect(store.authUsers.get('uid-bride')?.disabled).toBe(false);

    // Complaint resolution with suspension
    store.reports.set('rep-1', {
      reportId: 'rep-1',
      reporterUid: 'uid-other',
      reportedUid: 'uid-bride',
      reportedMatrimonyId: 'TM202600001',
      reason: 'FAKE_PROFILE',
      description: 'Duplicate misrepresentation',
      status: 'OPEN',
    });
    const comp = await updateComplaintStatusHandler('admin-1', adminDoc, {
      reportId: 'rep-1',
      status: 'RESOLVED',
      adminNotes: 'Confirmed duplicate misrepresentation; suspended.',
      suspendReportedUser: true,
    });
    expect(comp.status).toBe('RESOLVED');
    expect(store.users.get('uid-bride')?.accountStatus).toBe('SUSPENDED');

    const stats = await getAdminDashboardStatsHandler();
    expect(stats.totalRegistrations).toBe(1);
    expect(stats.totalBrides).toBe(1);
    expect(stats.successfulPayments).toBe(1);
    expect(stats.totalRevenueInr).toBe(100);
  });
});
