import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { adminDb, FieldValue } from '../config/firebase';
import { COLLECTIONS } from '../config/constants';
import { writeAuditLog } from '../utils/audit';
import {
  createDefaultHoroscopeRulesDocument,
  createDefaultPoruthamRule,
  DEFAULT_HOROSCOPE_DISCLAIMER_EN,
  DEFAULT_HOROSCOPE_DISCLAIMER_TA,
  PORUTHAM_METADATA,
  PORUTHAM_ORDER,
} from './constants';
import {
  evaluateTenPoruthams,
  normalizeNakshatra,
  normalizeRasi,
} from './poruthamEngine';
import type {
  AdminDocument,
  HoroscopeCompatibilityReport,
  HoroscopeDetailsDocument,
  HoroscopeRulesDocument,
  MemberHoroscopeSummary,
  PoruthamKey,
  PoruthamRuleConfig,
  PublicProfileDocument,
  UserDocument,
} from '../types/domain';

const targetUidSchema = z.object({
  targetUid: z.string().trim().min(4).max(128),
});

const horoscopeHouseSchema = z.object({
  houseIndex: z.number().int().min(0).max(11),
  planets: z.array(z.string().trim().min(1).max(16)).max(11),
});

export const updateMyHoroscopeSchema = z.object({
  rasi: z.string().trim().min(2).max(40),
  nakshatra: z.string().trim().min(2).max(40),
  pada: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).nullable().optional(),
  lagnam: z.string().trim().min(2).max(40),
  gothram: z.string().trim().max(60).default(''),
  dosham: z.enum(['NO_DOSHAM', 'CHEVVAI', 'RAHU_KETU', 'ANY', 'NOT_SPECIFIED']).default('NOT_SPECIFIED'),
  doshamDetails: z.string().trim().max(300).nullable().optional(),
  birthDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Birth date must be YYYY-MM-DD format.')
    .or(z.literal(''))
    .default(''),
  birthTime: z.string().trim().max(20).default(''),
  birthPlace: z.string().trim().max(120).default(''),
  rasiChart: z.array(horoscopeHouseSchema).length(12).optional(),
  navamsamChart: z.array(horoscopeHouseSchema).length(12).optional(),
  horoscopeDocPath: z.string().trim().max(300).nullable().optional(),
  horoscopeVisibility: z.enum(['MEMBERS', 'AUTHORIZED_ONLY', 'HIDDEN']).default('MEMBERS'),
  allowCompatibilityCheck: z.boolean().default(true),
});

const ruleTableSchema = z
  .object({
    countDirection: z.enum(['BRIDE_TO_GROOM', 'GROOM_TO_BRIDE']).optional(),
    passValues: z.array(z.number().int().min(1).max(27)).optional(),
    passMinCount: z.number().int().min(1).max(27).optional(),
    exceptionPairs: z.array(z.tuple([z.string().min(1), z.string().min(1)])).optional(),
    categoryBy: z.enum(['NAKSHATRA', 'RASI']).optional(),
    itemCategoryMap: z.record(z.string(), z.string()).optional(),
    pairOutcomes: z.record(z.string(), z.record(z.string(), z.enum(['PASS', 'FAIL', 'INDETERMINATE']))).optional(),
    allowedRasiPairs: z.record(z.string(), z.array(z.string())).optional(),
    rasiPassDistances: z.array(z.number().int().min(1).max(12)).optional(),
    groupMap: z.record(z.string(), z.string()).optional(),
    disallowSameGroup: z.boolean().optional(),
    incompatiblePairs: z.array(z.tuple([z.string().min(1), z.string().min(1)])).optional(),
    verifiedNakshatras: z.array(z.string().min(1)).optional(),
  })
  .nullable()
  .optional();

const ruleUpdateItemSchema = z.object({
  enabled: z.boolean().optional(),
  configured: z.boolean().optional(),
  source: z.string().trim().max(240).nullable().optional(),
  version: z.string().trim().max(40).nullable().optional(),
  mode: z
    .enum([
      'NAKSHATRA_COUNT_DISTANCES',
      'CATEGORY_PAIR_MATRIX',
      'RASI_PAIR_OR_DISTANCE',
      'DISJOINT_GROUP_RULE',
      'FORBIDDEN_PAIR_LIST',
    ])
    .optional(),
  interpretationPassEn: z.string().trim().max(400).nullable().optional(),
  interpretationPassTa: z.string().trim().max(400).nullable().optional(),
  interpretationFailEn: z.string().trim().max(400).nullable().optional(),
  interpretationFailTa: z.string().trim().max(400).nullable().optional(),
  table: ruleTableSchema,
});

export const updateHoroscopeRulesSchema = z.object({
  minimumPassCount: z.coerce.number().int().min(1).max(10).optional(),
  disclaimerEn: z.string().trim().min(10).max(600).optional(),
  disclaimerTa: z.string().trim().min(10).max(600).optional(),
  rules: z.record(z.string(), ruleUpdateItemSchema).optional(),
});

function createEmptyHouses() {
  return Array.from({ length: 12 }, (_, houseIndex) => ({ houseIndex, planets: [] as string[] }));
}

function pairDocId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('__');
}

function assertOwnedHoroscopeDocPath(uid: string, path: string | null | undefined) {
  if (!path) return;
  const expectedPrefix = `horoscopes/${uid}/`;
  if (!path.startsWith(expectedPrefix) || path.includes('..')) {
    throw new HttpsError('permission-denied', 'Horoscope document path must belong to your own storage folder.');
  }
}

export async function loadHoroscopeRulesDocument(): Promise<HoroscopeRulesDocument> {
  const defaults = createDefaultHoroscopeRulesDocument();
  const snap = await adminDb.collection(COLLECTIONS.APP_SETTINGS).doc('horoscopeRules').get();
  if (!snap.exists) {
    return defaults;
  }

  const raw = snap.data() as Partial<HoroscopeRulesDocument> | undefined;
  const mergedRules = { ...defaults.rules };
  if (raw?.rules) {
    for (const key of PORUTHAM_ORDER) {
      if (raw.rules[key]) {
        mergedRules[key] = {
          ...createDefaultPoruthamRule(key),
          ...raw.rules[key],
          key,
          nameEn: PORUTHAM_METADATA[key].nameEn,
          nameTa: PORUTHAM_METADATA[key].nameTa,
        };
      }
    }
  }

  return {
    ruleSetVersion: raw?.ruleSetVersion ?? defaults.ruleSetVersion,
    versionNumber: typeof raw?.versionNumber === 'number' ? raw.versionNumber : defaults.versionNumber,
    minimumPassCount: Number(raw?.minimumPassCount ?? raw?.minimumScore ?? defaults.minimumPassCount),
    minimumScore: Number(raw?.minimumPassCount ?? raw?.minimumScore ?? defaults.minimumPassCount),
    rules: mergedRules,
    disclaimerEn: raw?.disclaimerEn || DEFAULT_HOROSCOPE_DISCLAIMER_EN,
    disclaimerTa: raw?.disclaimerTa || DEFAULT_HOROSCOPE_DISCLAIMER_TA,
    updatedAt: (raw?.updatedAt as string) ?? '',
    updatedBy: raw?.updatedBy ?? null,
  };
}

async function hasAcceptedContactBetween(uidA: string, uidB: string): Promise<boolean> {
  const [aSnap, bSnap] = await Promise.all([
    adminDb
      .collection(COLLECTIONS.CONTACT_REQUESTS)
      .where('senderUid', '==', uidA)
      .where('receiverUid', '==', uidB)
      .where('status', '==', 'ACCEPTED')
      .limit(1)
      .get(),
    adminDb
      .collection(COLLECTIONS.CONTACT_REQUESTS)
      .where('senderUid', '==', uidB)
      .where('receiverUid', '==', uidA)
      .where('status', '==', 'ACCEPTED')
      .limit(1)
      .get(),
  ]);
  return !aSnap.empty || !bSnap.empty;
}

async function assertPeerCompatibilityAuthorized(callerUid: string, targetUid: string) {
  if (callerUid === targetUid) {
    throw new HttpsError('invalid-argument', 'Cannot compute compatibility against your own profile.');
  }

  const [callerUserSnap, callerProfSnap, targetUserSnap, targetProfSnap, callerHoroSnap, targetHoroSnap] =
    await Promise.all([
      adminDb.collection(COLLECTIONS.USERS).doc(callerUid).get(),
      adminDb.collection(COLLECTIONS.PROFILES).doc(callerUid).get(),
      adminDb.collection(COLLECTIONS.USERS).doc(targetUid).get(),
      adminDb.collection(COLLECTIONS.PROFILES).doc(targetUid).get(),
      adminDb.collection(COLLECTIONS.HOROSCOPE_DETAILS).doc(callerUid).get(),
      adminDb.collection(COLLECTIONS.HOROSCOPE_DETAILS).doc(targetUid).get(),
    ]);

  if (!callerUserSnap.exists || !callerProfSnap.exists) {
    throw new HttpsError('failed-precondition', 'Complete your profile before checking horoscope compatibility.');
  }
  const callerUser = callerUserSnap.data() as UserDocument;
  const callerProfile = callerProfSnap.data() as PublicProfileDocument;
  if (callerUser.accountStatus !== 'ACTIVE' || callerProfile.status !== 'APPROVED') {
    throw new HttpsError('permission-denied', 'Your account must be active and approved to check compatibility.');
  }
  if (callerUser.role !== 'BRIDE' && callerUser.role !== 'GROOM') {
    throw new HttpsError('permission-denied', 'Only Bride or Groom accounts can run member horoscope compatibility.');
  }

  if (!targetUserSnap.exists || !targetProfSnap.exists) {
    throw new HttpsError('not-found', 'Target member profile not found.');
  }
  const targetUser = targetUserSnap.data() as UserDocument;
  const targetProfile = targetProfSnap.data() as PublicProfileDocument;

  if (callerUser.blockedUids?.includes(targetUid) || targetUser.blockedUids?.includes(callerUid)) {
    throw new HttpsError('permission-denied', 'Compatibility is unavailable due to a block restriction.');
  }

  if (targetUser.accountStatus !== 'ACTIVE' || targetProfile.status !== 'APPROVED') {
    throw new HttpsError('failed-precondition', 'Target member profile must be active and approved.');
  }

  const acceptedContact = await hasAcceptedContactBetween(callerUid, targetUid);
  if (!targetProfile.isDiscoverable && !acceptedContact) {
    throw new HttpsError('permission-denied', 'Target profile is not currently discoverable.');
  }

  const callerHoro = callerHoroSnap.exists ? (callerHoroSnap.data() as HoroscopeDetailsDocument) : null;
  const targetHoro = targetHoroSnap.exists ? (targetHoroSnap.data() as HoroscopeDetailsDocument) : null;

  if (targetHoro?.horoscopeVisibility === 'HIDDEN' || targetHoro?.allowCompatibilityCheck === false) {
    throw new HttpsError(
      'permission-denied',
      'This member has restricted horoscope compatibility access via privacy settings.'
    );
  }
  if (targetHoro?.horoscopeVisibility === 'AUTHORIZED_ONLY' && !acceptedContact) {
    throw new HttpsError(
      'permission-denied',
      'Horoscope compatibility for this member is limited to accepted contact connections.'
    );
  }

  return {
    callerUser,
    callerProfile,
    targetUser,
    targetProfile,
    callerHoro,
    targetHoro,
  };
}

function buildSanitizedSummary(
  profile: PublicProfileDocument,
  horo: HoroscopeDetailsDocument | null
): MemberHoroscopeSummary {
  const rawRasi = horo?.rasi || profile.rasi;
  const rawNak = horo?.nakshatra || profile.nakshatra;
  const normalizedRasi = normalizeRasi(rawRasi);
  const normalizedNak = normalizeNakshatra(rawNak);

  if (!normalizedRasi || !normalizedNak) {
    throw new HttpsError(
      'invalid-argument',
      `Invalid or missing Rasi/Nakshatra value for member ${profile.matrimonyId ?? profile.uid}.`
    );
  }

  const rawLagnam = horo?.lagnam || profile.lagnam;
  const normalizedLagnam = normalizeRasi(rawLagnam) ?? (rawLagnam || 'Not specified');

  // Strict privacy filter: NEVER include birthDate, birthTime, birthPlace, or horoscopeDocPath
  return {
    uid: profile.uid,
    matrimonyId: profile.matrimonyId,
    fullName: profile.fullName,
    gender: profile.gender,
    rasi: normalizedRasi,
    nakshatra: normalizedNak,
    pada: horo?.pada ?? null,
    lagnam: normalizedLagnam,
    dosham: horo?.dosham ?? profile.dosham ?? 'NOT_SPECIFIED',
    hasHoroscopeDoc: Boolean(horo?.horoscopeDocPath || profile.hasHoroscopeDoc),
  };
}

export async function getMyHoroscopeDetailsHandler(callerUid: string) {
  const userSnap = await adminDb.collection(COLLECTIONS.USERS).doc(callerUid).get();
  if (!userSnap.exists) {
    throw new HttpsError('failed-precondition', 'User account not initialized.');
  }
  const user = userSnap.data() as UserDocument;
  if (user.accountStatus !== 'ACTIVE') {
    throw new HttpsError('permission-denied', 'Account is not active.');
  }

  const [horoSnap, profileSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.HOROSCOPE_DETAILS).doc(callerUid).get(),
    adminDb.collection(COLLECTIONS.PROFILES).doc(callerUid).get(),
  ]);

  const prof = profileSnap.exists ? (profileSnap.data() as PublicProfileDocument) : null;
  if (!horoSnap.exists) {
    if (!prof) {
      return { exists: false, details: null };
    }
    return {
      exists: false,
      details: {
        uid: callerUid,
        rasi: prof.rasi || '',
        nakshatra: prof.nakshatra || '',
        pada: null,
        lagnam: prof.lagnam || '',
        gothram: prof.gothram || '',
        dosham: prof.dosham ?? 'NOT_SPECIFIED',
        doshamDetails: null,
        birthDate: '',
        birthTime: '',
        birthPlace: '',
        rasiChart: createEmptyHouses(),
        navamsamChart: createEmptyHouses(),
        horoscopeDocUrl: null,
        horoscopeDocPath: null,
        horoscopeVisibility: 'MEMBERS' as const,
        allowCompatibilityCheck: true,
        updatedAt: '',
      },
    };
  }

  const data = horoSnap.data() as HoroscopeDetailsDocument;
  return {
    exists: true,
    details: {
      ...data,
      pada: data.pada ?? null,
      dosham: data.dosham ?? prof?.dosham ?? 'NOT_SPECIFIED',
      doshamDetails: data.doshamDetails ?? null,
      horoscopeVisibility: data.horoscopeVisibility ?? 'MEMBERS',
      allowCompatibilityCheck: data.allowCompatibilityCheck ?? true,
      rasiChart: data.rasiChart?.length === 12 ? data.rasiChart : createEmptyHouses(),
      navamsamChart: data.navamsamChart?.length === 12 ? data.navamsamChart : createEmptyHouses(),
    },
  };
}

export async function updateMyHoroscopeDetailsHandler(callerUid: string, rawInput: unknown) {
  const userSnap = await adminDb.collection(COLLECTIONS.USERS).doc(callerUid).get();
  if (!userSnap.exists) {
    throw new HttpsError('failed-precondition', 'User account not initialized.');
  }
  const user = userSnap.data() as UserDocument;
  if (user.accountStatus !== 'ACTIVE') {
    throw new HttpsError('permission-denied', 'Suspended or deactivated accounts cannot update horoscope details.');
  }

  const parsed = updateMyHoroscopeSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid horoscope payload.');
  }
  const input = parsed.data;

  const normalizedRasi = normalizeRasi(input.rasi);
  const normalizedNak = normalizeNakshatra(input.nakshatra);
  const normalizedLagnam = normalizeRasi(input.lagnam);
  if (!normalizedRasi) {
    throw new HttpsError('invalid-argument', `Unsupported Tamil Rasi value: ${input.rasi}`);
  }
  if (!normalizedNak) {
    throw new HttpsError('invalid-argument', `Unsupported Tamil Nakshatra value: ${input.nakshatra}`);
  }
  if (!normalizedLagnam) {
    throw new HttpsError('invalid-argument', `Unsupported Lagnam value: ${input.lagnam}`);
  }

  assertOwnedHoroscopeDocPath(callerUid, input.horoscopeDocPath);

  const horoRef = adminDb.collection(COLLECTIONS.HOROSCOPE_DETAILS).doc(callerUid);
  const profileRef = adminDb.collection(COLLECTIONS.PROFILES).doc(callerUid);

  await adminDb.runTransaction(async (tx) => {
    const [existingHoroSnap, profileSnap] = await Promise.all([tx.get(horoRef), tx.get(profileRef)]);
    const prevDocPath = existingHoroSnap.exists
      ? (existingHoroSnap.data() as HoroscopeDetailsDocument).horoscopeDocPath
      : null;
    const nextDocPath = input.horoscopeDocPath !== undefined ? input.horoscopeDocPath : prevDocPath;

    tx.set(
      horoRef,
      {
        uid: callerUid,
        rasi: normalizedRasi,
        nakshatra: normalizedNak,
        pada: input.pada ?? null,
        lagnam: normalizedLagnam,
        gothram: input.gothram,
        dosham: input.dosham,
        doshamDetails: input.doshamDetails ?? null,
        birthDate: input.birthDate,
        birthTime: input.birthTime,
        birthPlace: input.birthPlace,
        rasiChart: input.rasiChart ?? createEmptyHouses(),
        navamsamChart: input.navamsamChart ?? createEmptyHouses(),
        horoscopeDocUrl: null,
        horoscopeDocPath: nextDocPath ?? null,
        horoscopeVisibility: input.horoscopeVisibility,
        allowCompatibilityCheck: input.allowCompatibilityCheck,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    if (profileSnap.exists) {
      tx.update(profileRef, {
        rasi: normalizedRasi,
        nakshatra: normalizedNak,
        lagnam: normalizedLagnam,
        gothram: input.gothram,
        dosham: input.dosham,
        hasHoroscopeDoc: Boolean(nextDocPath),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  });

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: user.role,
    action: 'HOROSCOPE_DETAILS_UPDATED',
    targetCollection: COLLECTIONS.HOROSCOPE_DETAILS,
    targetId: callerUid,
    metadata: {
      horoscopeVisibility: input.horoscopeVisibility,
      allowCompatibilityCheck: input.allowCompatibilityCheck,
    },
  });

  return { ok: true, uid: callerUid };
}

export async function getHoroscopeRulesStatusHandler(
  callerUid: string,
  callerTokenRole: unknown,
  rawInput?: unknown
) {
  const inputSchema = z.object({ includeTables: z.boolean().optional() }).optional();
  const parsed = inputSchema.safeParse(rawInput ?? {});
  const wantsTables = parsed.success ? Boolean(parsed.data?.includeTables) : false;

  let isAdmin = false;
  if (wantsTables && callerTokenRole === 'ADMIN') {
    const adminSnap = await adminDb.collection(COLLECTIONS.ADMINS).doc(callerUid).get();
    isAdmin = adminSnap.exists && (adminSnap.data() as AdminDocument).active === true;
  }

  const rulesDoc = await loadHoroscopeRulesDocument();
  const summaryRules = PORUTHAM_ORDER.map((key) => {
    const r = rulesDoc.rules[key];
    return {
      key: r.key,
      nameEn: r.nameEn,
      nameTa: r.nameTa,
      enabled: r.enabled,
      configured: r.configured,
      source: r.source,
      version: r.version,
      mode: r.mode,
      interpretationPassEn: r.interpretationPassEn ?? null,
      interpretationPassTa: r.interpretationPassTa ?? null,
      interpretationFailEn: r.interpretationFailEn ?? null,
      interpretationFailTa: r.interpretationFailTa ?? null,
      ...(isAdmin ? { table: r.table ?? null } : {}),
    };
  });

  return {
    ruleSetVersion: rulesDoc.ruleSetVersion,
    versionNumber: rulesDoc.versionNumber,
    minimumPassCount: rulesDoc.minimumPassCount,
    disclaimerEn: rulesDoc.disclaimerEn,
    disclaimerTa: rulesDoc.disclaimerTa,
    configuredCount: summaryRules.filter((r) => r.configured && r.enabled).length,
    totalRules: PORUTHAM_ORDER.length,
    updatedAt: rulesDoc.updatedAt,
    rules: summaryRules,
  };
}

export async function updateHoroscopeRulesHandler(
  adminUid: string,
  adminDoc: AdminDocument,
  rawInput: unknown
) {
  if (!adminDoc.active) {
    throw new HttpsError('permission-denied', 'Administrator account is inactive.');
  }

  const parsed = updateHoroscopeRulesSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid horoscope rules update.');
  }

  const current = await loadHoroscopeRulesDocument();
  const nextRules = { ...current.rules };
  const changedKeys: PoruthamKey[] = [];

  if (parsed.data.rules) {
    for (const [rawKey, patch] of Object.entries(parsed.data.rules)) {
      if (!PORUTHAM_ORDER.includes(rawKey as PoruthamKey)) {
        throw new HttpsError('invalid-argument', `Unknown Porutham rule key: ${rawKey}`);
      }
      const key = rawKey as PoruthamKey;
      const existingRule = current.rules[key] ?? createDefaultPoruthamRule(key);
      const mergedRule: PoruthamRuleConfig = {
        ...existingRule,
        ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
        ...(patch.configured !== undefined ? { configured: patch.configured } : {}),
        ...(patch.source !== undefined ? { source: patch.source } : {}),
        ...(patch.version !== undefined ? { version: patch.version } : {}),
        ...(patch.mode !== undefined ? { mode: patch.mode } : {}),
        ...(patch.interpretationPassEn !== undefined ? { interpretationPassEn: patch.interpretationPassEn } : {}),
        ...(patch.interpretationPassTa !== undefined ? { interpretationPassTa: patch.interpretationPassTa } : {}),
        ...(patch.interpretationFailEn !== undefined ? { interpretationFailEn: patch.interpretationFailEn } : {}),
        ...(patch.interpretationFailTa !== undefined ? { interpretationFailTa: patch.interpretationFailTa } : {}),
        ...(patch.table !== undefined ? { table: patch.table } : {}),
      };

      if (mergedRule.configured) {
        if (!mergedRule.source || mergedRule.source.trim().length < 3) {
          throw new HttpsError(
            'invalid-argument',
            `${mergedRule.nameEn}: source citation (min 3 chars) is required when configured is true.`
          );
        }
        if (!mergedRule.version || mergedRule.version.trim().length < 1) {
          throw new HttpsError(
            'invalid-argument',
            `${mergedRule.nameEn}: rule version is required when configured is true.`
          );
        }
        if (!mergedRule.table) {
          throw new HttpsError(
            'invalid-argument',
            `${mergedRule.nameEn}: rule table definition is required when configured is true.`
          );
        }
      }

      nextRules[key] = mergedRule;
      changedKeys.push(key);
    }
  }

  const nextVersionNumber = current.versionNumber + 1;
  const nextRuleSetVersion = `v${nextVersionNumber}`;
  const minimumPassCount = parsed.data.minimumPassCount ?? current.minimumPassCount;
  const disclaimerEn = parsed.data.disclaimerEn ?? current.disclaimerEn;
  const disclaimerTa = parsed.data.disclaimerTa ?? current.disclaimerTa;

  await adminDb.collection(COLLECTIONS.APP_SETTINGS).doc('horoscopeRules').set(
    {
      ruleSetVersion: nextRuleSetVersion,
      versionNumber: nextVersionNumber,
      minimumPassCount,
      minimumScore: minimumPassCount,
      rules: nextRules,
      disclaimerEn,
      disclaimerTa,
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: adminUid,
    },
    { merge: true }
  );

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'HOROSCOPE_RULES_UPDATED',
    targetCollection: COLLECTIONS.APP_SETTINGS,
    targetId: 'horoscopeRules',
    metadata: {
      previousRuleSetVersion: current.ruleSetVersion,
      ruleSetVersion: nextRuleSetVersion,
      versionNumber: nextVersionNumber,
      minimumPassCount,
      changedKeys,
    },
  });

  return {
    ok: true,
    ruleSetVersion: nextRuleSetVersion,
    versionNumber: nextVersionNumber,
    minimumPassCount,
    changedKeys,
  };
}

export async function calculateHoroscopeCompatibilityHandler(
  callerUid: string,
  rawInput: unknown
): Promise<HoroscopeCompatibilityReport> {
  const parsed = targetUidSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }
  const { targetUid } = parsed.data;

  const { callerProfile, targetProfile, callerHoro, targetHoro } =
    await assertPeerCompatibilityAuthorized(callerUid, targetUid);

  const callerSummary = buildSanitizedSummary(callerProfile, callerHoro);
  const targetSummary = buildSanitizedSummary(targetProfile, targetHoro);

  const brideSummary =
    callerSummary.gender === 'FEMALE'
      ? callerSummary
      : targetSummary.gender === 'FEMALE'
        ? targetSummary
        : callerSummary;
  const groomSummary =
    brideSummary.uid === callerSummary.uid ? targetSummary : callerSummary;

  const rulesDoc = await loadHoroscopeRulesDocument();
  const reportId = pairDocId(callerUid, targetUid);
  const calculatedAtIso = new Date().toISOString();

  const report = evaluateTenPoruthams({
    reportId,
    brideSummary,
    groomSummary,
    rulesDoc,
    calculatedAtIso,
  });

  await adminDb.collection('horoscopeCompatibility').doc(reportId).set({
    ...report,
    updatedAt: FieldValue.serverTimestamp(),
  });

  return { ...report, cached: false, isStaleRuleVersion: false };
}

export async function getHoroscopeCompatibilityHandler(
  callerUid: string,
  rawInput: unknown
): Promise<HoroscopeCompatibilityReport> {
  const parsed = targetUidSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }
  const { targetUid } = parsed.data;

  // Enforce current consent, approval, active, and block status even for cached reads
  await assertPeerCompatibilityAuthorized(callerUid, targetUid);

  const reportId = pairDocId(callerUid, targetUid);
  const [cachedSnap, rulesDoc] = await Promise.all([
    adminDb.collection('horoscopeCompatibility').doc(reportId).get(),
    loadHoroscopeRulesDocument(),
  ]);

  if (cachedSnap.exists) {
    const data = cachedSnap.data() as HoroscopeCompatibilityReport;
    if (data.brideUid === callerUid || data.groomUid === callerUid) {
      return {
        ...data,
        cached: true,
        isStaleRuleVersion: data.ruleSetVersion !== rulesDoc.ruleSetVersion,
      };
    }
  }

  return calculateHoroscopeCompatibilityHandler(callerUid, { targetUid });
}
