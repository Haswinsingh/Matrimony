import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpsError } from 'firebase-functions/v2/https';

const store = {
  users: new Map<string, Record<string, unknown>>(),
  profiles: new Map<string, Record<string, unknown>>(),
  horoscopeDetails: new Map<string, Record<string, unknown>>(),
  partnerPreferences: new Map<string, Record<string, unknown>>(),
  favourites: new Map<string, Record<string, unknown>>(),
  profileInterests: new Map<string, Record<string, unknown>>(),
  recentlyViewed: new Map<string, Record<string, unknown>>(),
  contactRequests: new Array<Record<string, unknown>>(),
  appSettings: new Map<string, Record<string, unknown>>(),
};

function getMap(col: string) {
  switch (col) {
    case 'users':
      return store.users;
    case 'profiles':
      return store.profiles;
    case 'horoscopeDetails':
      return store.horoscopeDetails;
    case 'partnerPreferences':
      return store.partnerPreferences;
    case 'favourites':
      return store.favourites;
    case 'profileInterests':
      return store.profileInterests;
    case 'recentlyViewed':
      return store.recentlyViewed;
    case 'appSettings':
      return store.appSettings;
    default:
      return new Map<string, Record<string, unknown>>();
  }
}

function makeDocRef(col: string, id: string) {
  return {
    id,
    col,
    async get() {
      const data = getMap(col).get(id);
      return { exists: Boolean(data), data: () => data, id };
    },
    async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
      const map = getMap(col);
      const prev = opts?.merge ? map.get(id) ?? {} : {};
      map.set(id, { ...prev, ...data });
    },
    async delete() {
      getMap(col).delete(id);
    },
  };
}

function makeQuery(col: string) {
  const filters: Array<{ field: string; op: string; val: unknown }> = [];
  let sortField: string | null = null;
  let sortDir: 'asc' | 'desc' = 'asc';
  let cursorId: string | null = null;
  let maxLimit = 100;

  const q = {
    where(field: string, op: string, val: unknown) {
      filters.push({ field, op, val });
      return q;
    },
    orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
      sortField = field;
      sortDir = dir;
      return q;
    },
    startAfter(snap: { id?: string }) {
      cursorId = snap.id ?? null;
      return q;
    },
    limit(n: number) {
      maxLimit = n;
      return q;
    },
    async get() {
      if (col === 'contactRequests') {
        const matched = store.contactRequests.filter((doc) =>
          filters.every((f) => doc[f.field] === f.val)
        );
        return {
          empty: matched.length === 0,
          docs: matched.map((d) => ({ data: () => d })),
        };
      }

      let rows = Array.from(getMap(col).values()).filter((doc) =>
        filters.every((f) => (f.op === '==' ? doc[f.field] === f.val : true))
      );

      if (sortField) {
        rows = [...rows].sort((a, b) => {
          const av = a[sortField!];
          const bv = b[sortField!];
          if (av === bv) return 0;
          const cmp = String(av ?? '') < String(bv ?? '') ? -1 : 1;
          if (typeof av === 'number' && typeof bv === 'number') {
            return sortDir === 'asc' ? av - bv : bv - av;
          }
          return sortDir === 'asc' ? cmp : -cmp;
        });
      }

      if (cursorId) {
        const idx = rows.findIndex((r) => r.uid === cursorId);
        if (idx !== -1) rows = rows.slice(idx + 1);
      }

      rows = rows.slice(0, maxLimit);
      return {
        empty: rows.length === 0,
        docs: rows.map((d) => ({ id: String(d.uid ?? d.id ?? ''), data: () => d })),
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
      doc: (id: string) => makeDocRef(col, id),
    }),
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const tx = {
        get: (ref: ReturnType<typeof makeDocRef>) => ref.get(),
        set: (
          ref: ReturnType<typeof makeDocRef>,
          data: Record<string, unknown>,
          opts?: { merge?: boolean }
        ) => ref.set(data, opts),
      };
      return fn(tx);
    },
  },
  adminAuth: {},
  adminStorage: {},
  adminMessaging: {},
}));

import {
  getProfileForMemberHandler,
  getRecommendedProfilesHandler,
  getShortlistedProfilesHandler,
  recordProfileInterestHandler,
  searchProfilesHandler,
  toggleShortlistHandler,
} from '../search/searchService';
import { requireAuth } from '../utils/errors';

function seedProfile(uid: string, overrides: Record<string, unknown>) {
  store.profiles.set(uid, {
    uid,
    matrimonyId: `TM2026_${uid}`,
    role: 'BRIDE',
    gender: 'FEMALE',
    status: 'APPROVED',
    isDiscoverable: true,
    isVerified: true,
    fullName: `Member ${uid}`,
    age: 26,
    heightCm: 162,
    heightLabel: `5'4" (162 cm)`,
    religion: 'Hindu',
    community: 'Tamil',
    caste: 'Vellalar',
    motherTongue: 'Tamil',
    maritalStatus: 'NEVER_MARRIED',
    nativePlace: 'Madurai',
    nativeDistrict: 'Madurai',
    nativeState: 'Tamil Nadu',
    currentLocation: 'Chennai',
    currentCity: 'Chennai',
    qualification: 'M.E. CS',
    educationLevel: 'MASTERS',
    occupation: 'Software Engineer',
    employmentType: 'PRIVATE',
    annualSalaryInr: 1400000,
    workLocation: 'Chennai',
    familyBackground: 'Traditional Tamil Nuclear Family',
    familyType: 'NUCLEAR',
    familyStatus: 'UPPER_MIDDLE',
    familyValues: 'TRADITIONAL',
    rasi: 'Rishabam',
    nakshatra: 'Rohini',
    lagnam: 'Simmam',
    dosham: 'NO_DOSHAM',
    hasHoroscopeDoc: true,
    mainPhotoUrl: 'https://storage.example/photo.jpg',
    additionalPhotoUrls: [],
    paymentStatus: 'PAID',
    rejectionReason: 'Internal admin test note must not leak',
    approvedBy: 'admin-secret-uid',
    approvedAt: '2026-11-25T10:00:00.000Z',
    updatedAt: '2026-11-26T10:00:00.000Z',
    ...overrides,
  });
}

describe('Stage 7 Matrimony Search, Filters, Privacy & Shortlist', () => {
  beforeEach(() => {
    Object.values(store).forEach((m) => {
      if (Array.isArray(m)) m.length = 0;
      else m.clear();
    });

    store.users.set('caller-groom', {
      uid: 'caller-groom',
      role: 'GROOM',
      accountStatus: 'ACTIVE',
      blockedUids: ['bride-blocked-by-caller'],
    });
    seedProfile('caller-groom', {
      role: 'GROOM',
      gender: 'MALE',
      age: 29,
      heightCm: 178,
    });

    // Valid searchable brides
    seedProfile('bride-1', { age: 25, heightCm: 160, nativeDistrict: 'Coimbatore', rasi: 'Rishabam', approvedAt: '2026-11-27T10:00:00Z' });
    seedProfile('bride-2', { age: 28, heightCm: 165, nativeDistrict: 'Chennai', educationLevel: 'BACHELORS', rasi: 'Kadagam', approvedAt: '2026-11-26T10:00:00Z' });
    seedProfile('bride-3', { age: 23, heightCm: 158, nativeDistrict: 'Madurai', rasi: 'Kanni', approvedAt: '2026-11-25T10:00:00Z' });

    for (const id of ['bride-1', 'bride-2', 'bride-3']) {
      store.users.set(id, { uid: id, role: 'BRIDE', accountStatus: 'ACTIVE', blockedUids: [] });
    }

    // Excluded candidates
    seedProfile('bride-draft', { status: 'DRAFT', isDiscoverable: false });
    store.users.set('bride-draft', { uid: 'bride-draft', role: 'BRIDE', accountStatus: 'ACTIVE', blockedUids: [] });

    seedProfile('bride-hidden', { status: 'APPROVED', isDiscoverable: false });
    store.users.set('bride-hidden', { uid: 'bride-hidden', role: 'BRIDE', accountStatus: 'ACTIVE', blockedUids: [] });

    seedProfile('bride-suspended', { status: 'APPROVED', isDiscoverable: true });
    store.users.set('bride-suspended', { uid: 'bride-suspended', role: 'BRIDE', accountStatus: 'SUSPENDED', blockedUids: [] });

    seedProfile('bride-blocked-by-caller', { status: 'APPROVED', isDiscoverable: true });
    store.users.set('bride-blocked-by-caller', { uid: 'bride-blocked-by-caller', role: 'BRIDE', accountStatus: 'ACTIVE', blockedUids: [] });

    seedProfile('bride-blocked-caller', { status: 'APPROVED', isDiscoverable: true });
    store.users.set('bride-blocked-caller', { uid: 'bride-blocked-caller', role: 'BRIDE', accountStatus: 'ACTIVE', blockedUids: ['caller-groom'] });

    // Own profile appearing if caller searches GROOM
    store.horoscopeDetails.set('bride-1', {
      uid: 'bride-1',
      rasi: 'Rishabam',
      nakshatra: 'Rohini',
      lagnam: 'Simmam',
      birthTime: '04:15 AM (SECRET)',
      birthPlace: 'Pollachi Hospital (SECRET)',
      horoscopeDocPath: 'horoscopes/bride-1/jathagam.pdf',
      rasiChart: [],
      navamsamChart: [],
    });
  });

  it('returns only approved, active, discoverable, unblocked profiles and excludes self & private fields', async () => {
    const res = await searchProfilesHandler('caller-groom', { lookingFor: 'BRIDE' });
    const uids = res.items.map((i) => i.uid);

    expect(uids.sort()).toEqual(['bride-1', 'bride-2', 'bride-3']);
    for (const item of res.items) {
      expect('rejectionReason' in item).toBe(false);
      expect('approvedBy' in item).toBe(false);
      expect('paymentStatus' in item).toBe(false);
      expect('mobileNumber' in item).toBe(false);
      expect('familyAddress' in item).toBe(false);
    }

    // Searching GROOM excludes caller-groom's own profile
    const groomSearch = await searchProfilesHandler('caller-groom', { lookingFor: 'GROOM' });
    expect(groomSearch.items.some((i) => i.uid === 'caller-groom')).toBe(false);
  });

  it('supports age, height, education, location, and horoscope filters + sorting & pagination', async () => {
    const ageFiltered = await searchProfilesHandler('caller-groom', {
      lookingFor: 'BRIDE',
      ageMin: 24,
      ageMax: 29,
      heightMinCm: 160,
      sortBy: 'AGE_ASC',
    });
    expect(ageFiltered.items.map((i) => i.uid)).toEqual(['bride-1', 'bride-2']);

    const eduLoc = await searchProfilesHandler('caller-groom', {
      lookingFor: 'BRIDE',
      educationLevel: 'BACHELORS',
      nativeDistrict: 'Chennai',
    });
    expect(eduLoc.items.map((i) => i.uid)).toEqual(['bride-2']);

    const horo = await searchProfilesHandler('caller-groom', {
      lookingFor: 'BRIDE',
      rasi: 'Kanni',
    });
    expect(horo.items.map((i) => i.uid)).toEqual(['bride-3']);

    // Cursor pagination
    const page1 = await searchProfilesHandler('caller-groom', {
      lookingFor: 'BRIDE',
      sortBy: 'AGE_ASC',
      limit: 2,
    });
    expect(page1.items.map((i) => i.uid)).toEqual(['bride-3', 'bride-1']);
    expect(page1.nextCursor).toBe('bride-1');

    const page2 = await searchProfilesHandler('caller-groom', {
      lookingFor: 'BRIDE',
      sortBy: 'AGE_ASC',
      limit: 2,
      cursorUid: page1.nextCursor!,
    });
    expect(page2.items.map((i) => i.uid)).toEqual(['bride-2']);
  });

  it('rejects invalid filter ranges, unauthenticated requests, and suspended callers', async () => {
    expect(() =>
      requireAuth({ auth: undefined, data: {}, rawRequest: {} as never, acceptsStreaming: false })
    ).toThrowError(HttpsError);

    await expect(
      searchProfilesHandler('caller-groom', { lookingFor: 'BRIDE', ageMin: 35, ageMax: 25 })
    ).rejects.toThrowError(/Minimum age cannot exceed/);

    await expect(
      searchProfilesHandler('caller-groom', { lookingFor: 'BRIDE', heightMinCm: 180, heightMaxCm: 160 })
    ).rejects.toThrowError(/Minimum height cannot exceed/);

    await expect(
      searchProfilesHandler('bride-suspended', { lookingFor: 'GROOM' })
    ).rejects.toThrowError(/Suspended/);
  });

  it('handles shortlisting, duplicate prevention, removal, interest recording, and blocks self-shortlist', async () => {
    await expect(
      toggleShortlistHandler('caller-groom', { targetUid: 'caller-groom', action: 'ADD' })
    ).rejects.toThrowError(/cannot shortlist their own/);

    await expect(
      toggleShortlistHandler('caller-groom', { targetUid: 'bride-blocked-by-caller', action: 'ADD' })
    ).rejects.toThrowError(/blocked/);

    // Add twice -> idempotent single doc
    await toggleShortlistHandler('caller-groom', { targetUid: 'bride-1', action: 'ADD' });
    await toggleShortlistHandler('caller-groom', { targetUid: 'bride-1', action: 'ADD' });
    expect(store.favourites.size).toBe(1);

    const shortlisted = await getShortlistedProfilesHandler('caller-groom');
    expect(shortlisted.items.map((i) => i.uid)).toEqual(['bride-1']);

    await toggleShortlistHandler('caller-groom', { targetUid: 'bride-1', action: 'REMOVE' });
    const afterRemove = await getShortlistedProfilesHandler('caller-groom');
    expect(afterRemove.items.length).toBe(0);

    // Interest recording idempotency
    const int1 = await recordProfileInterestHandler('caller-groom', { targetUid: 'bride-1' });
    const int2 = await recordProfileInterestHandler('caller-groom', { targetUid: 'bride-1' });
    expect(int1.alreadyRecorded).toBe(false);
    expect(int2.alreadyRecorded).toBe(true);
  });

  it('enforces privacy on getProfileForMember and returns honest disclaimer in getRecommendedProfiles', async () => {
    await expect(
      getProfileForMemberHandler('caller-groom', { targetUid: 'bride-draft' })
    ).rejects.toThrowError(/unavailable/);

    await expect(
      getProfileForMemberHandler('caller-groom', { targetUid: 'bride-blocked-caller' })
    ).rejects.toThrowError(/unavailable/);

    const detail = await getProfileForMemberHandler('caller-groom', { targetUid: 'bride-1' });
    expect(detail.profile.uid).toBe('bride-1');
    expect('birthTime' in (detail.horoscopeSummary ?? {})).toBe(false);
    expect('birthPlace' in (detail.horoscopeSummary ?? {})).toBe(false);
    expect('horoscopeDocPath' in (detail.horoscopeSummary ?? {})).toBe(false);

    const recs = await getRecommendedProfilesHandler('caller-groom', { limit: 5 });
    expect(recs.poruthamRulesConfigured).toBe(false);
    expect(recs.disclaimer).toContain('do not guarantee');
  });
});
