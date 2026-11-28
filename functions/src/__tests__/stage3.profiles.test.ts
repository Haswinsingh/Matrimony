import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpsError } from 'firebase-functions/v2/https';

const store = {
  users: new Map<string, Record<string, unknown>>(),
  profiles: new Map<string, Record<string, unknown>>(),
  profilePrivate: new Map<string, Record<string, unknown>>(),
  partnerPreferences: new Map<string, Record<string, unknown>>(),
  horoscopeDetails: new Map<string, Record<string, unknown>>(),
  counters: new Map<string, Record<string, unknown>>(),
  auditLogs: new Map<string, Record<string, unknown>>(),
};

function getCollectionMap(col: string) {
  switch (col) {
    case 'users':
      return store.users;
    case 'profiles':
      return store.profiles;
    case 'profilePrivate':
      return store.profilePrivate;
    case 'partnerPreferences':
      return store.partnerPreferences;
    case 'horoscopeDetails':
      return store.horoscopeDetails;
    case 'counters':
      return store.counters;
    default:
      return store.auditLogs;
  }
}

function makeDocRef(col: string, id: string) {
  return {
    id,
    col,
    async get() {
      const data = getCollectionMap(col).get(id);
      return {
        exists: Boolean(data),
        data: () => data,
        ref: makeDocRef(col, id),
      };
    },
    async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
      const map = getCollectionMap(col);
      const prev = opts?.merge ? map.get(id) ?? {} : {};
      map.set(id, { ...prev, ...data });
    },
    async update(data: Record<string, unknown>) {
      const map = getCollectionMap(col);
      const prev = map.get(id);
      if (!prev) throw new Error(`Doc ${col}/${id} not found`);
      map.set(id, { ...prev, ...data });
    },
    async delete() {
      getCollectionMap(col).delete(id);
    },
  };
}

// Serialize simulated transactions to mirror Firestore optimistic/serialized counter locking
let txQueue: Promise<unknown> = Promise.resolve();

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
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const run = txQueue.then(() => {
        const tx = {
          get: (ref: ReturnType<typeof makeDocRef>) => ref.get(),
          set: (
            ref: ReturnType<typeof makeDocRef>,
            data: Record<string, unknown>,
            opts?: { merge?: boolean }
          ) => ref.set(data, opts),
          update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) =>
            ref.update(data),
          delete: (ref: ReturnType<typeof makeDocRef>) => ref.delete(),
        };
        return fn(tx);
      });
      txQueue = run.catch(() => undefined);
      return run;
    },
  },
  adminAuth: {},
  adminStorage: {},
  adminMessaging: {},
}));

import { adminDb } from '../config/firebase';
import {
  allocateMatrimonyIdInTransaction,
  deleteRegistrationDraftHandler,
  getRegistrationDraftHandler,
  saveRegistrationDraftHandler,
  submitRegistrationHandler,
  updateMyProfileHandler,
} from '../profiles/profileService';

const validPayload = {
  step1: {
    memberRole: 'BRIDE',
    fullName: 'Kaviya Sundaram',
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
    qualification: 'M.E. Computer Science',
    educationLevel: 'MASTERS',
    institution: 'Anna University',
    occupation: 'Software Architect',
    company: 'Zoho Corp',
    monthlySalaryInr: 120000,
    annualSalaryInr: 1440000,
    workLocation: 'Chennai',
  },
  step3: {
    fatherName: 'Sundaram Pillai',
    fatherOccupation: 'Retired Engineer',
    motherName: 'Meena Sundaram',
    motherOccupation: 'Homemaker',
    brothersCount: 1,
    brothersMarried: 0,
    sistersCount: 0,
    sistersMarried: 0,
    familyBackground: 'Traditional Tamil Nuclear Family',
    familyAddress: '42 Anna Nagar West, Chennai 600040',
    familyIncomeInr: 800000,
  },
  step4: {
    rasi: 'Rishabam',
    nakshatra: 'Rohini',
    lagnam: 'Simmam',
    gothram: 'Bharadwaj',
    birthDate: '1998-06-15',
    birthTime: '06:30',
    birthPlace: 'Coimbatore',
    rasiChart: Array.from({ length: 12 }, (_, houseIndex) => ({ houseIndex, planets: [] })),
    navamsamChart: Array.from({ length: 12 }, (_, houseIndex) => ({ houseIndex, planets: [] })),
    horoscopeDocUrl: 'https://firebasestorage.googleapis.com/v0/b/test/o/horoscopes%2Fuid-1%2Fj.pdf',
    horoscopeDocPath: 'horoscopes/uid-1/j.pdf',
  },
  step5: {
    mainPhotoUrl: 'https://firebasestorage.googleapis.com/v0/b/test/o/profile-photos%2Fuid-1%2Fmain.jpg',
    additionalPhotoUrls: [],
  },
  step6: {
    ageMin: 26,
    ageMax: 33,
    heightMinCm: 168,
    heightMaxCm: 185,
    preferredEducation: 'Postgraduate / Engineering',
    preferredOccupation: 'Software / Management',
    minAnnualSalaryInr: 1000000,
    preferredLocation: 'Chennai / Bengaluru',
    preferredRasi: 'Simmam',
    preferredNakshatra: 'Magam',
    familyPreferences: 'Respectful traditional Tamil family',
  },
};

describe('Stage 3 Registration, Drafts, PII Separation & Matrimony ID', () => {
  beforeEach(() => {
    store.users.clear();
    store.profiles.clear();
    store.profilePrivate.clear();
    store.partnerPreferences.clear();
    store.horoscopeDetails.clear();
    store.counters.clear();
    store.auditLogs.clear();

    store.users.set('uid-1', {
      uid: 'uid-1',
      role: 'BRIDE',
      accountStatus: 'ACTIVE',
    });
    store.users.set('uid-2', {
      uid: 'uid-2',
      role: 'GROOM',
      accountStatus: 'ACTIVE',
    });
  });

  it('saves, resumes, and updates drafts while keeping private PII out of profiles', async () => {
    const res = await saveRegistrationDraftHandler('uid-1', {
      registrationStep: 3,
      step1: validPayload.step1,
      step3: validPayload.step3,
    });
    expect(res.status).toBe('DRAFT');

    const draft = await getRegistrationDraftHandler('uid-1');
    expect(draft.exists).toBe(true);
    expect(draft.profile?.status).toBe('DRAFT');
    expect(draft.profile?.matrimonyId).toBeNull();
    expect(draft.profile?.isDiscoverable).toBe(false);

    // Private fields live strictly in profilePrivate and never in searchable profiles
    const publicDoc = store.profiles.get('uid-1') ?? {};
    expect('mobileNumber' in publicDoc).toBe(false);
    expect('email' in publicDoc).toBe(false);
    expect('familyAddress' in publicDoc).toBe(false);
    expect('fatherName' in publicDoc).toBe(false);
    expect(store.profilePrivate.get('uid-1')?.mobileNumber).toBe('9876543210');
    expect(store.profilePrivate.get('uid-1')?.familyAddress).toContain('Anna Nagar');

    // Draft deletion works while unpaid DRAFT
    const del = await deleteRegistrationDraftHandler('uid-1');
    expect(del.ok).toBe(true);
    expect(store.profiles.has('uid-1')).toBe(false);
  });

  it('validates registration fields and rejects underage or unowned storage paths', async () => {
    await expect(
      submitRegistrationHandler('uid-1', {
        ...validPayload,
        step1: { ...validPayload.step1, dob: '2015-01-01' },
      })
    ).rejects.toThrowError(/18 years old/);

    await expect(
      submitRegistrationHandler('uid-1', {
        ...validPayload,
        step4: { ...validPayload.step4, horoscopeDocPath: 'horoscopes/uid-2/stolen.pdf' },
      })
    ).rejects.toThrowError(/Invalid storage path ownership/);
  });

  it('submits validated registration to PENDING_PAYMENT and prevents duplicate submission', async () => {
    const submitted = await submitRegistrationHandler('uid-1', validPayload);
    expect(submitted.status).toBe('PENDING_PAYMENT');
    expect(submitted.matrimonyId).toBeNull();
    expect(store.profiles.get('uid-1')?.isDiscoverable).toBe(false);

    // Duplicate submission blocked
    await expect(submitRegistrationHandler('uid-1', validPayload)).rejects.toThrowError(
      /already submitted/
    );

    // Cannot overwrite submitted profile as draft
    await expect(
      saveRegistrationDraftHandler('uid-1', { registrationStep: 1, step1: validPayload.step1 })
    ).rejects.toThrowError(/Cannot overwrite registration draft/);
  });

  it('prevents unapproved members from setting isDiscoverable=true or editing suspended profiles', async () => {
    await submitRegistrationHandler('uid-1', validPayload);
    await updateMyProfileHandler('uid-1', {
      isDiscoverable: true,
      step2: { workLocation: 'Bengaluru' },
    });
    expect(store.profiles.get('uid-1')?.isDiscoverable).toBe(false);
    expect(store.profiles.get('uid-1')?.workLocation).toBe('Bengaluru');

    store.profiles.set('uid-1', {
      ...(store.profiles.get('uid-1') ?? {}),
      status: 'SUSPENDED',
    });
    await expect(
      updateMyProfileHandler('uid-1', { step2: { workLocation: 'Madurai' } })
    ).rejects.toThrowError(HttpsError);
  });

  it('generates unique sequential Matrimony IDs safely under concurrent transactions', async () => {
    const ids = await Promise.all(
      ['uid-a', 'uid-b', 'uid-c', 'uid-d', 'uid-e'].map((uid) =>
        adminDb.runTransaction((tx) =>
          allocateMatrimonyIdInTransaction(tx as FirebaseFirestore.Transaction, uid)
        )
      )
    );

    const year = new Date().getFullYear();
    expect(new Set(ids).size).toBe(5);
    expect(ids).toEqual([
      `TM${year}00001`,
      `TM${year}00002`,
      `TM${year}00003`,
      `TM${year}00004`,
      `TM${year}00005`,
    ]);
  });
});
