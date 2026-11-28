import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpsError } from 'firebase-functions/v2/https';

let seqCounter = 0;

const store = {
  users: new Map<string, Record<string, unknown>>(),
  admins: new Map<string, Record<string, unknown>>(),
  profiles: new Map<string, Record<string, unknown>>(),
  horoscopeDetails: new Map<string, Record<string, unknown>>(),
  horoscopeCompatibility: new Map<string, Record<string, unknown>>(),
  contactRequests: new Map<string, Record<string, unknown>>(),
  favourites: new Map<string, Record<string, unknown>>(),
  profileInterests: new Map<string, Record<string, unknown>>(),
  recentlyViewed: new Map<string, Record<string, unknown>>(),
  appSettings: new Map<string, Record<string, unknown>>(),
  auditLogs: new Map<string, Record<string, unknown>>(),
};

function getMap(col: string) {
  switch (col) {
    case 'users':
      return store.users;
    case 'admins':
      return store.admins;
    case 'profiles':
      return store.profiles;
    case 'horoscopeDetails':
      return store.horoscopeDetails;
    case 'horoscopeCompatibility':
      return store.horoscopeCompatibility;
    case 'contactRequests':
      return store.contactRequests;
    case 'favourites':
      return store.favourites;
    case 'profileInterests':
      return store.profileInterests;
    case 'recentlyViewed':
      return store.recentlyViewed;
    case 'appSettings':
      return store.appSettings;
    case 'auditLogs':
      return store.auditLogs;
    default:
      return new Map<string, Record<string, unknown>>();
  }
}

function makeDocRef(col: string, providedId?: string) {
  const id = providedId ?? `auto_${++seqCounter}`;
  return {
    id,
    col,
    async get() {
      const data = getMap(col).get(id);
      return { exists: Boolean(data), data: () => data, id, ref: makeDocRef(col, id) };
    },
    async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
      const map = getMap(col);
      const prev = opts?.merge ? map.get(id) ?? {} : {};
      map.set(id, { ...prev, ...data });
    },
    async update(data: Record<string, unknown>) {
      const map = getMap(col);
      const prev = map.get(id);
      if (!prev) throw new Error(`${col}/${id} missing`);
      map.set(id, { ...prev, ...data });
    },
  };
}

function makeQuery(col: string) {
  const filters: Array<{ field: string; op: string; val: unknown }> = [];
  let maxLimit = 100;

  const q = {
    where(field: string, op: string, val: unknown) {
      filters.push({ field, op, val });
      return q;
    },
    orderBy() {
      return q;
    },
    limit(n: number) {
      maxLimit = n;
      return q;
    },
    async get() {
      const matched = Array.from(getMap(col).entries())
        .filter(([, doc]) =>
          filters.every((f) => {
            if (f.op === '==') return doc[f.field] === f.val;
            if (f.op === 'in' && Array.isArray(f.val)) return f.val.includes(doc[f.field]);
            return true;
          })
        )
        .slice(0, maxLimit);
      return {
        empty: matched.length === 0,
        docs: matched.map(([id, data]) => ({ id, data: () => data, ref: makeDocRef(col, id) })),
      };
    },
  };
  return q;
}

vi.mock('../config/firebase', () => ({
  FieldValue: { serverTimestamp: () => 'SERVER_TS' },
  adminDb: {
    collection(col: string) {
      return {
        doc: (id?: string) => makeDocRef(col, id),
        where: (field: string, op: string, val: unknown) => makeQuery(col).where(field, op, val),
      };
    },
    async runTransaction<T>(fn: (tx: {
      get: (ref: ReturnType<typeof makeDocRef>) => ReturnType<ReturnType<typeof makeDocRef>['get']>;
      set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>, opts?: { merge?: boolean }) => void;
      update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => void;
    }) => Promise<T>): Promise<T> {
      const tx = {
        get: (ref: ReturnType<typeof makeDocRef>) => ref.get(),
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>, opts?: { merge?: boolean }) => {
          void ref.set(data, opts);
        },
        update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => {
          void ref.update(data);
        },
      };
      return fn(tx);
    },
  },
}));

import {
  calculateHoroscopeCompatibilityHandler,
  getHoroscopeCompatibilityHandler,
  getHoroscopeRulesStatusHandler,
  getMyHoroscopeDetailsHandler,
  updateHoroscopeRulesHandler,
  updateMyHoroscopeDetailsHandler,
} from '../horoscope/horoscopeService';
import { evaluateSinglePorutham, evaluateTenPoruthams } from '../horoscope/poruthamEngine';
import { createDefaultHoroscopeRulesDocument } from '../horoscope/constants';
import { getProfileForMemberHandler } from '../search/searchService';
import { requireActiveAdmin } from '../utils/errors';

function seedApprovedMember(
  uid: string,
  role: 'BRIDE' | 'GROOM',
  opts: {
    rasi?: string;
    nakshatra?: string;
    horoscopeVisibility?: 'MEMBERS' | 'AUTHORIZED_ONLY' | 'HIDDEN';
    allowCompatibilityCheck?: boolean;
    status?: 'APPROVED' | 'PENDING_APPROVAL';
  } = {}
) {
  store.users.set(uid, {
    uid,
    role,
    accountStatus: 'ACTIVE',
    blockedUids: [],
  });
  store.profiles.set(uid, {
    uid,
    matrimonyId: `TM2026_${uid}`,
    role,
    gender: role === 'BRIDE' ? 'FEMALE' : 'MALE',
    fullName: `Member ${uid}`,
    age: 26,
    heightCm: 168,
    heightLabel: `5'6" (168 cm)`,
    religion: 'Hindu',
    community: 'Tamil',
    caste: 'Mudaliar',
    maritalStatus: 'NEVER_MARRIED',
    nativePlace: 'Madurai',
    nativeDistrict: 'Madurai',
    currentCity: 'Chennai',
    qualification: 'B.E.',
    educationLevel: 'BACHELORS',
    occupation: 'Engineer',
    annualSalaryInr: 900000,
    workLocation: 'Chennai',
    familyBackground: 'Nuclear',
    rasi: opts.rasi ?? 'Mesham',
    nakshatra: opts.nakshatra ?? 'Ashwini',
    lagnam: 'Mesham',
    gothram: 'Bharadwaj',
    dosham: 'NO_DOSHAM',
    hasHoroscopeDoc: true,
    mainPhotoUrl: null,
    additionalPhotoUrls: [],
    isVerified: true,
    status: opts.status ?? 'APPROVED',
    isDiscoverable: true,
  });
  store.horoscopeDetails.set(uid, {
    uid,
    rasi: opts.rasi ?? 'Mesham',
    nakshatra: opts.nakshatra ?? 'Ashwini',
    pada: 2,
    lagnam: 'Mesham',
    gothram: 'Bharadwaj',
    dosham: 'NO_DOSHAM',
    doshamDetails: 'Private family dosham note',
    birthDate: '1999-05-14',
    birthTime: '06:42',
    birthPlace: 'Madurai Hospital',
    rasiChart: Array.from({ length: 12 }, (_, houseIndex) => ({ houseIndex, planets: [] })),
    navamsamChart: Array.from({ length: 12 }, (_, houseIndex) => ({ houseIndex, planets: [] })),
    horoscopeDocUrl: null,
    horoscopeDocPath: `horoscopes/${uid}/jathagam.pdf`,
    horoscopeVisibility: opts.horoscopeVisibility ?? 'MEMBERS',
    allowCompatibilityCheck: opts.allowCompatibilityCheck ?? true,
  });
}

// Explicit test-fixture rules approved by admin inside test setup (not hardcoded in production defaults)
function buildApprovedTestRulesPayload() {
  return {
    minimumPassCount: 6,
    rules: {
      DINA: {
        enabled: true,
        configured: true,
        source: 'Owner-Approved Test Fixture Panchangam v1',
        version: '2026.1',
        mode: 'NAKSHATRA_COUNT_DISTANCES',
        interpretationPassEn: 'Configured Dina distance satisfied.',
        interpretationPassTa: 'தினப் பொருத்த விதி நிறைவேறியது.',
        interpretationFailEn: 'Configured Dina distance not satisfied.',
        interpretationFailTa: 'தினப் பொருத்த விதி நிறைவேறவில்லை.',
        table: { countDirection: 'BRIDE_TO_GROOM', passValues: [2, 4, 6, 8, 9, 11, 13, 15, 18, 20, 24, 26] },
      },
      GANA: {
        enabled: true,
        configured: true,
        source: 'Owner-Approved Test Fixture Panchangam v1',
        version: '2026.1',
        mode: 'CATEGORY_PAIR_MATRIX',
        table: {
          categoryBy: 'NAKSHATRA',
          itemCategoryMap: { Ashwini: 'DEVA', Rohini: 'MANUSHYA', Krithigai: 'RAKSHASA' },
          pairOutcomes: {
            DEVA: { DEVA: 'PASS', MANUSHYA: 'PASS', RAKSHASA: 'FAIL' },
            MANUSHYA: { DEVA: 'PASS', MANUSHYA: 'PASS', RAKSHASA: 'FAIL' },
            RAKSHASA: { DEVA: 'FAIL', MANUSHYA: 'FAIL', RAKSHASA: 'PASS' },
          },
        },
      },
      MAHENDRA: {
        enabled: true,
        configured: true,
        source: 'Owner-Approved Test Fixture Panchangam v1',
        version: '2026.1',
        mode: 'NAKSHATRA_COUNT_DISTANCES',
        table: { countDirection: 'BRIDE_TO_GROOM', passValues: [4, 7, 10, 13, 16, 19, 22, 25] },
      },
      STHREE_DHEERGAM: {
        enabled: true,
        configured: true,
        source: 'Owner-Approved Test Fixture Panchangam v1',
        version: '2026.1',
        mode: 'NAKSHATRA_COUNT_DISTANCES',
        table: { countDirection: 'BRIDE_TO_GROOM', passMinCount: 13 },
      },
      YONI: {
        enabled: true,
        configured: true,
        source: 'Owner-Approved Test Fixture Panchangam v1',
        version: '2026.1',
        mode: 'CATEGORY_PAIR_MATRIX',
        table: {
          categoryBy: 'NAKSHATRA',
          itemCategoryMap: { Ashwini: 'HORSE', Rohini: 'SERPENT', Bharani: 'ELEPHANT' },
          pairOutcomes: {
            HORSE: { HORSE: 'PASS', SERPENT: 'PASS', ELEPHANT: 'PASS' },
            SERPENT: { HORSE: 'PASS', SERPENT: 'PASS', ELEPHANT: 'PASS' },
          },
        },
      },
      RASI: {
        enabled: true,
        configured: true,
        source: 'Owner-Approved Test Fixture Panchangam v1',
        version: '2026.1',
        mode: 'RASI_PAIR_OR_DISTANCE',
        table: { countDirection: 'BRIDE_TO_GROOM', rasiPassDistances: [1, 7, 9, 10, 11, 12] },
      },
      RASI_ATHIPATHI: {
        enabled: true,
        configured: true,
        source: 'Owner-Approved Test Fixture Panchangam v1',
        version: '2026.1',
        mode: 'CATEGORY_PAIR_MATRIX',
        table: {
          categoryBy: 'RASI',
          itemCategoryMap: { Mesham: 'MARS', Rishabam: 'VENUS', Mithunam: 'MERCURY' },
          pairOutcomes: {
            MARS: { VENUS: 'PASS', MERCURY: 'FAIL', MARS: 'PASS' },
          },
        },
      },
      VASYA: {
        enabled: true,
        configured: true,
        source: 'Owner-Approved Test Fixture Panchangam v1',
        version: '2026.1',
        mode: 'RASI_PAIR_OR_DISTANCE',
        table: {
          allowedRasiPairs: {
            Mesham: ['Simmam', 'Viruchigam', 'Rishabam'],
          },
        },
      },
      RAJJU: {
        enabled: true,
        configured: true,
        source: 'Owner-Approved Test Fixture Panchangam v1',
        version: '2026.1',
        mode: 'DISJOINT_GROUP_RULE',
        table: {
          groupMap: { Ashwini: 'PADA', Rohini: 'KANTHA', Bharani: 'OORU' },
          disallowSameGroup: true,
        },
      },
      VEDHA: {
        enabled: true,
        configured: true,
        source: 'Owner-Approved Test Fixture Panchangam v1',
        version: '2026.1',
        mode: 'FORBIDDEN_PAIR_LIST',
        table: {
          incompatiblePairs: [['Ashwini', 'Kettai']],
          verifiedNakshatras: ['Ashwini', 'Rohini', 'Kettai', 'Bharani'],
        },
      },
    },
  };
}

describe('Stage 9 – Tamil Horoscope Matching & Compatibility Engine', () => {
  beforeEach(() => {
    seqCounter = 0;
    store.users.clear();
    store.admins.clear();
    store.profiles.clear();
    store.horoscopeDetails.clear();
    store.horoscopeCompatibility.clear();
    store.contactRequests.clear();
    store.favourites.clear();
    store.profileInterests.clear();
    store.recentlyViewed.clear();
    store.appSettings.clear();
    store.auditLogs.clear();

    store.admins.set('admin_1', {
      uid: 'admin_1',
      email: 'admin@example.com',
      displayName: 'Moderator',
      adminLevel: 'SUPER_ADMIN',
      active: true,
    });

    // Mesham/Ashwini (1) -> Rishabam/Rohini (4): Dina count 4 (pass), Mahendra 4 (pass), Sthree Dheergam 4 (<13 fail),
    // Rasi dist 2 (fail), Gana PASS, Yoni PASS, Rasi Athipathi PASS, Vasya PASS, Rajju PASS, Vedha PASS
    seedApprovedMember('bride_1', 'BRIDE', { rasi: 'Mesham', nakshatra: 'Ashwini' });
    seedApprovedMember('groom_1', 'GROOM', { rasi: 'Rishabam', nakshatra: 'Rohini' });
  });

  it('marks all 10 Poruthams as NOT_CONFIGURED when no verified rules exist', async () => {
    const report = await calculateHoroscopeCompatibilityHandler('groom_1', { targetUid: 'bride_1' });
    expect(report.overallStatus).toBe('NOT_CONFIGURED');
    expect(report.configuredCount).toBe(0);
    expect(report.unconfiguredCount).toBe(10);
    expect(report.results.every((r) => r.status === 'NOT_CONFIGURED')).toBe(true);
    expect(report.traditionalInterpretationEn).toBeNull();
    expect(report.traditionalInterpretationTa).toBeNull();
  });

  it('enforces admin-only rule updates, source/version validation, versioning, and audit logs', async () => {
    await expect(
      requireActiveAdmin({ auth: { uid: 'groom_1', token: { role: 'GROOM' } } })
    ).rejects.toThrow(HttpsError);

    await expect(
      updateHoroscopeRulesHandler(
        'admin_1',
        { uid: 'admin_1', adminLevel: 'SUPER_ADMIN', active: true, email: '', displayName: '', createdBy: '', createdAt: '', updatedAt: '' },
        { rules: { DINA: { configured: true, source: '', version: '', table: {} } } }
      )
    ).rejects.toThrow('source citation');

    const updateRes = await updateHoroscopeRulesHandler(
      'admin_1',
      { uid: 'admin_1', adminLevel: 'SUPER_ADMIN', active: true, email: '', displayName: '', createdBy: '', createdAt: '', updatedAt: '' },
      buildApprovedTestRulesPayload()
    );

    expect(updateRes.ruleSetVersion).toBe('v1');
    expect(updateRes.changedKeys).toHaveLength(10);

    const logs = Array.from(store.auditLogs.values()).filter((l) => l.action === 'HOROSCOPE_RULES_UPDATED');
    expect(logs).toHaveLength(1);
    expect(logs[0].metadata).toMatchObject({ ruleSetVersion: 'v1', versionNumber: 1 });

    // Non-admins do not receive raw table details via getHoroscopeRulesStatusHandler
    const memberRules = await getHoroscopeRulesStatusHandler('groom_1', 'GROOM', { includeTables: true });
    expect(memberRules.configuredCount).toBe(10);
    expect((memberRules.rules[0] as Record<string, unknown>).table).toBeUndefined();
  });

  it('evaluates each configured Porutham rule deterministically in English and Tamil', async () => {
    await updateHoroscopeRulesHandler(
      'admin_1',
      { uid: 'admin_1', adminLevel: 'SUPER_ADMIN', active: true, email: '', displayName: '', createdBy: '', createdAt: '', updatedAt: '' },
      buildApprovedTestRulesPayload()
    );

    const report1 = await calculateHoroscopeCompatibilityHandler('groom_1', { targetUid: 'bride_1' });
    const report2 = await calculateHoroscopeCompatibilityHandler('groom_1', { targetUid: 'bride_1' });

    const byKey = new Map(report1.results.map((r) => [r.key, r]));
    expect(byKey.get('DINA')?.status).toBe('PASS');
    expect(byKey.get('GANA')?.status).toBe('PASS');
    expect(byKey.get('MAHENDRA')?.status).toBe('PASS');
    expect(byKey.get('STHREE_DHEERGAM')?.status).toBe('FAIL');
    expect(byKey.get('YONI')?.status).toBe('PASS');
    expect(byKey.get('RASI')?.status).toBe('FAIL');
    expect(byKey.get('RASI_ATHIPATHI')?.status).toBe('PASS');
    expect(byKey.get('VASYA')?.status).toBe('PASS');
    expect(byKey.get('RAJJU')?.status).toBe('PASS');
    expect(byKey.get('VEDHA')?.status).toBe('PASS');

    expect(report1.passedCount).toBe(8);
    expect(report1.failedCount).toBe(2);
    expect(report1.overallStatus).toBe('MATCHED');
    expect(report1.ruleSetVersion).toBe('v1');
    expect(report1.traditionalInterpretationEn).toContain('8 passed');
    expect(report1.traditionalInterpretationTa).toContain('8 பொருந்தியுள்ளன');
    expect(report1.disclaimerEn).toContain('not scientific fact');
    expect(report1.disclaimerTa).toContain('அறிவியல் உண்மையோ');

    // Deterministic output for identical inputs and rules
    expect(report1.results).toEqual(report2.results);
    expect(report1.overallStatus).toBe(report2.overallStatus);

    // Same Rajju group should mark overallStatus NOT_COMPATIBLE
    seedApprovedMember('groom_same_rajju', 'GROOM', { rasi: 'Mesham', nakshatra: 'Ashwini' });
    const sameRajjuReport = await calculateHoroscopeCompatibilityHandler('groom_same_rajju', { targetUid: 'bride_1' });
    expect(sameRajjuReport.results.find((r) => r.key === 'RAJJU')?.status).toBe('FAIL');
    expect(sameRajjuReport.overallStatus).toBe('NOT_COMPATIBLE');
  });

  it('rejects invalid Rasi/Nakshatra values and returns INDETERMINATE when mappings are missing', async () => {
    await expect(
      updateMyHoroscopeDetailsHandler('groom_1', {
        rasi: 'InvalidSign',
        nakshatra: 'Ashwini',
        lagnam: 'Mesham',
      })
    ).rejects.toThrow('Unsupported Tamil Rasi');

    await expect(
      updateMyHoroscopeDetailsHandler('groom_1', {
        rasi: 'Mesham',
        nakshatra: 'UnknownStar',
        lagnam: 'Mesham',
      })
    ).rejects.toThrow('Unsupported Tamil Nakshatra');

    const rules = createDefaultHoroscopeRulesDocument();
    rules.rules.GANA = {
      ...rules.rules.GANA,
      configured: true,
      enabled: true,
      source: 'Partial Table',
      version: '1.0',
      table: {
        categoryBy: 'NAKSHATRA',
        itemCategoryMap: { Ashwini: 'DEVA' }, // Rohini intentionally missing
        pairOutcomes: { DEVA: { DEVA: 'PASS' } },
      },
    };

    const res = evaluateSinglePorutham(
      rules.rules.GANA,
      { rasi: 'Mesham', nakshatra: 'Ashwini' },
      { rasi: 'Rishabam', nakshatra: 'Rohini' }
    );
    expect(res.status).toBe('INDETERMINATE');

    const fullReport = evaluateTenPoruthams({
      reportId: 'pair_1',
      brideSummary: {
        uid: 'bride_1',
        matrimonyId: 'TM1',
        fullName: 'A',
        gender: 'FEMALE',
        rasi: 'Mesham',
        nakshatra: 'Ashwini',
        pada: 1,
        lagnam: 'Mesham',
        dosham: 'NO_DOSHAM',
        hasHoroscopeDoc: false,
      },
      groomSummary: {
        uid: 'groom_1',
        matrimonyId: 'TM2',
        fullName: 'B',
        gender: 'MALE',
        rasi: 'Rishabam',
        nakshatra: 'Rohini',
        pada: 2,
        lagnam: 'Rishabam',
        dosham: 'NO_DOSHAM',
        hasHoroscopeDoc: false,
      },
      rulesDoc: rules,
    });
    expect(fullReport.overallStatus).toBe('INSUFFICIENT_DATA');
    expect(fullReport.indeterminateCount).toBe(1);
    expect(fullReport.unconfiguredCount).toBe(9);
  });

  it('enforces approval status, horoscope privacy consent, and protects private birth details', async () => {
    seedApprovedMember('unapproved_bride', 'BRIDE', { status: 'PENDING_APPROVAL' });
    await expect(
      calculateHoroscopeCompatibilityHandler('groom_1', { targetUid: 'unapproved_bride' })
    ).rejects.toThrow('must be active and approved');

    // HIDDEN visibility blocks both compatibility calculation & profile detail summary
    seedApprovedMember('hidden_bride', 'BRIDE', { horoscopeVisibility: 'HIDDEN' });
    await expect(
      calculateHoroscopeCompatibilityHandler('groom_1', { targetUid: 'hidden_bride' })
    ).rejects.toThrow('restricted horoscope compatibility');

    const hiddenProfView = await getProfileForMemberHandler('groom_1', { targetUid: 'hidden_bride' });
    expect(hiddenProfView.horoscopeSummary).toBeNull();

    // AUTHORIZED_ONLY requires ACCEPTED contact request
    seedApprovedMember('auth_bride', 'BRIDE', { horoscopeVisibility: 'AUTHORIZED_ONLY' });
    await expect(
      calculateHoroscopeCompatibilityHandler('groom_1', { targetUid: 'auth_bride' })
    ).rejects.toThrow('accepted contact connections');

    store.contactRequests.set('req_ok', {
      requestId: 'req_ok',
      senderUid: 'groom_1',
      receiverUid: 'auth_bride',
      status: 'ACCEPTED',
    });

    const authorizedReport = await calculateHoroscopeCompatibilityHandler('groom_1', {
      targetUid: 'auth_bride',
    });
    expect(authorizedReport.brideMatrimonyId).toBe('TM2026_auth_bride');

    // Verify zero private birth fields leak in compatibility report or cached document
    const serialized = JSON.stringify(authorizedReport);
    expect(serialized).not.toContain('1999-05-14');
    expect(serialized).not.toContain('06:42');
    expect(serialized).not.toContain('Madurai Hospital');
    expect(serialized).not.toContain('jathagam.pdf');
    expect(serialized).not.toContain('Private family dosham note');

    // Owner endpoint DOES return private birth details for owner
    const ownerHoro = await getMyHoroscopeDetailsHandler('auth_bride');
    expect(ownerHoro.details?.birthDate).toBe('1999-05-14');
    expect(ownerHoro.details?.birthTime).toBe('06:42');
    expect(ownerHoro.details?.birthPlace).toBe('Madurai Hospital');
  });

  it('tracks stale ruleSetVersion on cached compatibility reports after admin rule update', async () => {
    await calculateHoroscopeCompatibilityHandler('groom_1', { targetUid: 'bride_1' });

    await updateHoroscopeRulesHandler(
      'admin_1',
      { uid: 'admin_1', adminLevel: 'SUPER_ADMIN', active: true, email: '', displayName: '', createdBy: '', createdAt: '', updatedAt: '' },
      buildApprovedTestRulesPayload()
    );

    const cached = await getHoroscopeCompatibilityHandler('groom_1', { targetUid: 'bride_1' });
    expect(cached.cached).toBe(true);
    expect(cached.ruleSetVersion).toBe('unconfigured-v0');
    expect(cached.isStaleRuleVersion).toBe(true);
  });
});
