import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { adminDb, FieldValue } from '../config/firebase';
import { COLLECTIONS } from '../config/constants';
import type {
  HoroscopeDetailsDocument,
  MemberDiscoveryProfile,
  PartnerPreferencesDocument,
  PublicProfileDocument,
  UserDocument,
} from '../types/domain';

const MAX_PAGE_SIZE = 24;
const MAX_CURSOR_BATCH_READ = 60;

export const searchProfilesSchema = z
  .object({
    lookingFor: z.enum(['BRIDE', 'GROOM']),
    matrimonyId: z.string().trim().max(32).optional(),
    keyword: z.string().trim().max(80).optional(),
    ageMin: z.coerce.number().int().min(18).max(75).optional(),
    ageMax: z.coerce.number().int().min(18).max(75).optional(),
    heightMinCm: z.coerce.number().int().min(130).max(220).optional(),
    heightMaxCm: z.coerce.number().int().min(130).max(220).optional(),
    maritalStatus: z
      .enum(['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'AWAITING_DIVORCE'])
      .optional(),
    community: z.string().trim().max(60).optional(),
    caste: z.string().trim().max(80).optional(),
    motherTongue: z.string().trim().max(40).optional(),
    nativePlace: z.string().trim().max(80).optional(),
    nativeDistrict: z.string().trim().max(80).optional(),
    nativeState: z.string().trim().max(80).optional(),
    educationLevel: z
      .enum(['DIPLOMA', 'BACHELORS', 'MASTERS', 'DOCTORATE', 'PROFESSIONAL', 'OTHER'])
      .optional(),
    degree: z.string().trim().max(80).optional(),
    employmentType: z
      .enum(['PRIVATE', 'GOVERNMENT', 'BUSINESS', 'SELF_EMPLOYED', 'NOT_WORKING'])
      .optional(),
    occupation: z.string().trim().max(80).optional(),
    workLocation: z.string().trim().max(80).optional(),
    salaryMinInr: z.coerce.number().min(0).max(1000000000).optional(),
    salaryMaxInr: z.coerce.number().min(0).max(1000000000).optional(),
    familyType: z.enum(['NUCLEAR', 'JOINT']).optional(),
    familyStatus: z.enum(['MIDDLE_CLASS', 'UPPER_MIDDLE', 'AFFLUENT', 'TRADITIONAL']).optional(),
    familyValues: z.enum(['TRADITIONAL', 'MODERATE', 'LIBERAL']).optional(),
    rasi: z.string().trim().max(40).optional(),
    nakshatra: z.string().trim().max(40).optional(),
    doshamPreference: z
      .enum(['NO_DOSHAM', 'CHEVVAI', 'RAHU_KETU', 'ANY', 'NOT_SPECIFIED'])
      .optional(),
    hasHoroscopeDoc: z.boolean().optional(),
    verifiedOnly: z.boolean().optional(),
    withPhotosOnly: z.boolean().optional(),
    recentlyJoinedDays: z.coerce.number().int().min(1).max(365).optional(),
    recentlyUpdatedDays: z.coerce.number().int().min(1).max(365).optional(),
    sortBy: z
      .enum(['RECENTLY_JOINED', 'RECENTLY_UPDATED', 'AGE_ASC', 'AGE_DESC'])
      .default('RECENTLY_JOINED'),
    limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(12),
    cursorUid: z.string().trim().min(1).max(128).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.ageMin !== undefined && val.ageMax !== undefined && val.ageMin > val.ageMax) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ageMin'],
        message: 'Minimum age cannot exceed maximum age.',
      });
    }
    if (
      val.heightMinCm !== undefined &&
      val.heightMaxCm !== undefined &&
      val.heightMinCm > val.heightMaxCm
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['heightMinCm'],
        message: 'Minimum height cannot exceed maximum height.',
      });
    }
    if (
      val.salaryMinInr !== undefined &&
      val.salaryMaxInr !== undefined &&
      val.salaryMinInr > val.salaryMaxInr
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['salaryMinInr'],
        message: 'Minimum annual income cannot exceed maximum income.',
      });
    }
  });

export const targetProfileSchema = z.object({
  targetUid: z.string().trim().min(4).max(128),
});

export const toggleShortlistSchema = z.object({
  targetUid: z.string().trim().min(4).max(128),
  action: z.enum(['ADD', 'REMOVE']),
});

export const recordInterestSchema = z.object({
  targetUid: z.string().trim().min(4).max(128),
  note: z.string().trim().max(240).optional(),
});

function toIsoString(ts: unknown): string | null {
  if (!ts) return null;
  if (typeof ts === 'string') return ts;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toISOString();
  }
  return null;
}

function toEpochMs(ts: unknown): number {
  const iso = toIsoString(ts);
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

export function sanitizeForMemberDiscovery(
  p: PublicProfileDocument,
  options?: { shortlisted?: boolean; interestRecorded?: boolean }
): MemberDiscoveryProfile {
  return {
    uid: p.uid,
    matrimonyId: p.matrimonyId,
    role: p.role,
    gender: p.gender,
    fullName: p.fullName,
    age: p.age,
    heightCm: p.heightCm,
    heightLabel: p.heightLabel,
    religion: p.religion,
    community: p.community,
    caste: p.caste,
    motherTongue: p.motherTongue ?? 'Tamil',
    maritalStatus: p.maritalStatus,
    nativePlace: p.nativePlace,
    nativeDistrict: p.nativeDistrict,
    nativeState: p.nativeState ?? 'Tamil Nadu',
    currentCity: p.currentCity || p.currentLocation,
    qualification: p.qualification,
    educationLevel: p.educationLevel,
    occupation: p.occupation,
    employmentType: p.employmentType,
    annualSalaryInr: p.annualSalaryInr,
    workLocation: p.workLocation,
    familyBackground: p.familyBackground,
    familyType: p.familyType,
    familyStatus: p.familyStatus,
    familyValues: p.familyValues,
    rasi: p.rasi,
    nakshatra: p.nakshatra,
    lagnam: p.lagnam,
    dosham: p.dosham,
    hasHoroscopeDoc: Boolean(p.hasHoroscopeDoc),
    mainPhotoUrl: p.mainPhotoUrl ?? null,
    additionalPhotoUrls: Array.isArray(p.additionalPhotoUrls) ? p.additionalPhotoUrls : [],
    isVerified: Boolean(p.isVerified),
    shortlisted: options?.shortlisted,
    interestRecorded: options?.interestRecorded,
    approvedAt: toIsoString(p.approvedAt),
    updatedAt: toIsoString(p.updatedAt),
  };
}

async function assertActiveSearchCaller(uid: string): Promise<UserDocument> {
  const snap = await adminDb.collection(COLLECTIONS.USERS).doc(uid).get();
  if (!snap.exists) {
    throw new HttpsError('failed-precondition', 'User account is not initialized.');
  }
  const user = snap.data() as UserDocument;
  if (user.accountStatus !== 'ACTIVE') {
    throw new HttpsError('permission-denied', 'Suspended or deactivated accounts cannot search profiles.');
  }
  return user;
}

async function isTargetDiscoverableAndUnblocked(
  caller: UserDocument,
  targetUid: string
): Promise<{ ok: boolean; profile?: PublicProfileDocument; targetUser?: UserDocument }> {
  if (targetUid === caller.uid) return { ok: false };
  if (caller.blockedUids?.includes(targetUid)) return { ok: false };

  const [targetUserSnap, targetProfileSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.USERS).doc(targetUid).get(),
    adminDb.collection(COLLECTIONS.PROFILES).doc(targetUid).get(),
  ]);

  if (!targetUserSnap.exists || !targetProfileSnap.exists) return { ok: false };
  const targetUser = targetUserSnap.data() as UserDocument;
  const profile = targetProfileSnap.data() as PublicProfileDocument;

  if (targetUser.accountStatus !== 'ACTIVE') return { ok: false };
  if (targetUser.blockedUids?.includes(caller.uid)) return { ok: false };
  if (profile.status !== 'APPROVED' || profile.isDiscoverable !== true) return { ok: false };

  return { ok: true, profile, targetUser };
}

function matchesFilters(
  p: PublicProfileDocument,
  f: z.infer<typeof searchProfilesSchema>,
  nowMs: number
): boolean {
  if (f.matrimonyId) {
    const idNorm = (p.matrimonyId ?? '').toLowerCase();
    if (!idNorm.includes(f.matrimonyId.toLowerCase())) return false;
  }
  if (f.keyword) {
    const kw = f.keyword.toLowerCase();
    const hay = `${p.fullName} ${p.qualification} ${p.occupation} ${p.nativePlace} ${p.nativeDistrict} ${p.workLocation} ${p.caste}`.toLowerCase();
    if (!hay.includes(kw)) return false;
  }
  if (f.ageMin !== undefined && p.age < f.ageMin) return false;
  if (f.ageMax !== undefined && p.age > f.ageMax) return false;
  if (f.heightMinCm !== undefined && p.heightCm < f.heightMinCm) return false;
  if (f.heightMaxCm !== undefined && p.heightCm > f.heightMaxCm) return false;
  if (f.maritalStatus && p.maritalStatus !== f.maritalStatus) return false;
  if (f.community && !p.community.toLowerCase().includes(f.community.toLowerCase())) return false;
  if (f.caste && !p.caste.toLowerCase().includes(f.caste.toLowerCase())) return false;
  if (
    f.motherTongue &&
    !(p.motherTongue ?? 'Tamil').toLowerCase().includes(f.motherTongue.toLowerCase())
  ) {
    return false;
  }
  if (f.nativePlace && !p.nativePlace.toLowerCase().includes(f.nativePlace.toLowerCase())) {
    return false;
  }
  if (f.nativeDistrict && p.nativeDistrict !== f.nativeDistrict) return false;
  if (
    f.nativeState &&
    !(p.nativeState ?? 'Tamil Nadu').toLowerCase().includes(f.nativeState.toLowerCase())
  ) {
    return false;
  }
  if (f.educationLevel && p.educationLevel !== f.educationLevel) return false;
  if (f.degree && !p.qualification.toLowerCase().includes(f.degree.toLowerCase())) return false;
  if (f.employmentType && p.employmentType !== f.employmentType) return false;
  if (f.occupation && !p.occupation.toLowerCase().includes(f.occupation.toLowerCase())) return false;
  if (f.workLocation && !p.workLocation.toLowerCase().includes(f.workLocation.toLowerCase())) {
    return false;
  }
  if (f.salaryMinInr !== undefined && p.annualSalaryInr < f.salaryMinInr) return false;
  if (f.salaryMaxInr !== undefined && p.annualSalaryInr > f.salaryMaxInr) return false;
  if (f.familyType && p.familyType !== f.familyType) return false;
  if (f.familyStatus && p.familyStatus !== f.familyStatus) return false;
  if (f.familyValues && p.familyValues !== f.familyValues) return false;
  if (f.rasi && p.rasi !== f.rasi) return false;
  if (f.nakshatra && p.nakshatra !== f.nakshatra) return false;
  if (
    f.doshamPreference &&
    f.doshamPreference !== 'ANY' &&
    p.dosham !== f.doshamPreference
  ) {
    return false;
  }
  if (f.hasHoroscopeDoc === true && !p.hasHoroscopeDoc) return false;
  if (f.verifiedOnly === true && !p.isVerified) return false;
  if (f.withPhotosOnly === true && !p.mainPhotoUrl) return false;

  if (f.recentlyJoinedDays !== undefined) {
    const approvedMs = toEpochMs(p.approvedAt);
    if (approvedMs > 0 && nowMs - approvedMs > f.recentlyJoinedDays * 86400000) return false;
  }
  if (f.recentlyUpdatedDays !== undefined) {
    const updatedMs = toEpochMs(p.updatedAt);
    if (updatedMs > 0 && nowMs - updatedMs > f.recentlyUpdatedDays * 86400000) return false;
  }

  return true;
}

export async function searchProfilesHandler(callerUid: string, rawInput: unknown) {
  const caller = await assertActiveSearchCaller(callerUid);

  const parsed = searchProfilesSchema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    throw new HttpsError(
      'invalid-argument',
      parsed.error.issues[0]?.message ?? 'Invalid search filters.'
    );
  }
  const filters = parsed.data;
  const targetGender = filters.lookingFor === 'BRIDE' ? 'FEMALE' : 'MALE';

  let q = adminDb
    .collection(COLLECTIONS.PROFILES)
    .where('gender', '==', targetGender)
    .where('status', '==', 'APPROVED')
    .where('isDiscoverable', '==', true);

  if (filters.rasi) {
    q = q.where('rasi', '==', filters.rasi);
  } else if (filters.nakshatra) {
    q = q.where('nakshatra', '==', filters.nakshatra);
  } else if (filters.maritalStatus) {
    q = q.where('maritalStatus', '==', filters.maritalStatus);
  } else if (filters.educationLevel) {
    q = q.where('educationLevel', '==', filters.educationLevel);
  } else if (filters.nativeDistrict) {
    q = q.where('nativeDistrict', '==', filters.nativeDistrict);
  }

  if (filters.sortBy === 'AGE_ASC') {
    q = q.orderBy('age', 'asc');
  } else if (filters.sortBy === 'AGE_DESC') {
    q = q.orderBy('age', 'desc');
  } else if (filters.sortBy === 'RECENTLY_UPDATED') {
    q = q.orderBy('updatedAt', 'desc');
  } else {
    q = q.orderBy('approvedAt', 'desc');
  }

  if (filters.cursorUid) {
    const cursorSnap = await adminDb.collection(COLLECTIONS.PROFILES).doc(filters.cursorUid).get();
    if (cursorSnap.exists) {
      q = q.startAfter(cursorSnap);
    }
  }

  const batchSnap = await q.limit(MAX_CURSOR_BATCH_READ).get();
  const candidates = batchSnap.docs.map((d) => d.data() as PublicProfileDocument);

  // Load caller's shortlist & interest docs to annotate returned cards cleanly
  const [favSnap, interestSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.FAVOURITES).where('uid', '==', callerUid).get(),
    adminDb.collection('profileInterests').where('uid', '==', callerUid).get(),
  ]);
  const favSet = new Set(favSnap.docs.map((d) => String(d.data().targetUid)));
  const interestSet = new Set(interestSnap.docs.map((d) => String(d.data().targetUid)));

  const nowMs = Date.now();
  const matched: MemberDiscoveryProfile[] = [];
  let lastScannedUid: string | null = null;

  for (const cand of candidates) {
    lastScannedUid = cand.uid;
    if (cand.uid === callerUid) continue;
    if (caller.blockedUids?.includes(cand.uid)) continue;
    if (cand.status !== 'APPROVED' || cand.isDiscoverable !== true) continue;
    if (!matchesFilters(cand, filters, nowMs)) continue;

    // Verify target user account is active and has not blocked caller
    const userSnap = await adminDb.collection(COLLECTIONS.USERS).doc(cand.uid).get();
    if (!userSnap.exists) continue;
    const targetUser = userSnap.data() as UserDocument;
    if (targetUser.accountStatus !== 'ACTIVE') continue;
    if (targetUser.blockedUids?.includes(callerUid)) continue;

    matched.push(
      sanitizeForMemberDiscovery(cand, {
        shortlisted: favSet.has(cand.uid),
        interestRecorded: interestSet.has(cand.uid),
      })
    );

    if (matched.length >= filters.limit) break;
  }

  const hasMore = batchSnap.docs.length === MAX_CURSOR_BATCH_READ || matched.length >= filters.limit;

  return {
    items: matched,
    nextCursor: matched.length > 0 ? (lastScannedUid ?? matched[matched.length - 1].uid) : null,
    hasMore: batchSnap.docs.length >= filters.limit && matched.length >= filters.limit,
    scannedCount: batchSnap.docs.length,
    note: hasMore ? 'Use nextCursor to load additional matching profiles.' : 'End of matching results.',
  };
}

export async function getProfileForMemberHandler(callerUid: string, rawInput: unknown) {
  const caller = await assertActiveSearchCaller(callerUid);
  const parsed = targetProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }
  const { targetUid } = parsed.data;

  const check = await isTargetDiscoverableAndUnblocked(caller, targetUid);
  if (!check.ok || !check.profile) {
    throw new HttpsError('not-found', 'Profile is unavailable or restricted.');
  }

  const [horoSnap, favSnap, interestSnap, reqA, reqB] = await Promise.all([
    adminDb.collection(COLLECTIONS.HOROSCOPE_DETAILS).doc(targetUid).get(),
    adminDb.collection(COLLECTIONS.FAVOURITES).doc(`${callerUid}_${targetUid}`).get(),
    adminDb.collection('profileInterests').doc(`${callerUid}_${targetUid}`).get(),
    adminDb
      .collection(COLLECTIONS.CONTACT_REQUESTS)
      .where('senderUid', '==', callerUid)
      .where('receiverUid', '==', targetUid)
      .limit(1)
      .get(),
    adminDb
      .collection(COLLECTIONS.CONTACT_REQUESTS)
      .where('senderUid', '==', targetUid)
      .where('receiverUid', '==', callerUid)
      .limit(1)
      .get(),
  ]);

  // Record private recentlyViewed entry for caller only (never exposed to target)
  await adminDb
    .collection(COLLECTIONS.RECENTLY_VIEWED)
    .doc(`${callerUid}_${targetUid}`)
    .set(
      {
        id: `${callerUid}_${targetUid}`,
        uid: callerUid,
        targetUid,
        viewedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

  const horo = horoSnap.exists ? (horoSnap.data() as HoroscopeDetailsDocument) : null;
  const reqDoc = !reqA.empty ? reqA.docs[0].data() : !reqB.empty ? reqB.docs[0].data() : null;
  const isContactAccepted = reqDoc ? String(reqDoc.status) === 'ACCEPTED' : false;
  const horoVisibility = horo?.horoscopeVisibility ?? 'MEMBERS';

  let horoscopeSummary: {
    rasi: string;
    nakshatra: string;
    lagnam: string;
    rasiChart: HoroscopeDetailsDocument['rasiChart'];
    navamsamChart: HoroscopeDetailsDocument['navamsamChart'];
    hasHoroscopeDoc: boolean;
    visibility: string;
  } | null = null;

  if (horo && horoVisibility !== 'HIDDEN') {
    const showCharts = horoVisibility === 'MEMBERS' || isContactAccepted;
    horoscopeSummary = {
      rasi: horo.rasi,
      nakshatra: horo.nakshatra,
      lagnam: horo.lagnam,
      rasiChart: showCharts ? horo.rasiChart ?? [] : [],
      navamsamChart: showCharts ? horo.navamsamChart ?? [] : [],
      hasHoroscopeDoc: Boolean(horo.horoscopeDocPath),
      visibility: horoVisibility,
      // Exact birthDate, birthTime, birthPlace, and signed horoscope doc URL remain restricted
    };
  }

  return {
    profile: sanitizeForMemberDiscovery(check.profile, {
      shortlisted: favSnap.exists,
      interestRecorded: interestSnap.exists,
    }),
    horoscopeSummary,
    contactStatus: reqDoc ? String(reqDoc.status) : 'NONE',
    contactPrivacyNotice:
      'Mobile number, email, family address, exact birth time/place, and horoscope document are private until mutual contact request acceptance.',
  };
}

export async function getRecommendedProfilesHandler(callerUid: string, rawInput: unknown) {
  const caller = await assertActiveSearchCaller(callerUid);
  const inputSchema = z.object({
    limit: z.coerce.number().int().min(1).max(20).default(10),
  });
  const parsed = inputSchema.safeParse(rawInput ?? {});
  const limit = parsed.success ? parsed.data.limit : 10;

  const targetGender = caller.role === 'BRIDE' ? 'MALE' : 'FEMALE';
  const [prefSnap, rulesSnap, candidatesSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.PARTNER_PREFERENCES).doc(callerUid).get(),
    adminDb.collection(COLLECTIONS.APP_SETTINGS).doc('horoscopeRules').get(),
    adminDb
      .collection(COLLECTIONS.PROFILES)
      .where('gender', '==', targetGender)
      .where('status', '==', 'APPROVED')
      .where('isDiscoverable', '==', true)
      .limit(50)
      .get(),
  ]);

  const prefs = prefSnap.exists ? (prefSnap.data() as PartnerPreferencesDocument) : null;
  const rawRules = rulesSnap.exists ? (rulesSnap.data()?.rules as Record<string, { configured?: boolean; enabled?: boolean }> | undefined) : undefined;
  const poruthamRulesConfigured = Boolean(
    rulesSnap.exists &&
      (rulesSnap.data()?.rasiCompatibilityMatrix ||
        (rawRules && Object.values(rawRules).some((r) => r?.configured === true && r?.enabled === true)))
  );

  const recommendations: Array<{
    profile: MemberDiscoveryProfile;
    preferenceMatchPercent: number | null;
    matchedCriteria: string[];
    unmatchedCriteria: string[];
  }> = [];

  for (const docSnap of candidatesSnap.docs) {
    const p = docSnap.data() as PublicProfileDocument;
    if (p.uid === callerUid) continue;
    if (caller.blockedUids?.includes(p.uid)) continue;

    const userSnap = await adminDb.collection(COLLECTIONS.USERS).doc(p.uid).get();
    if (!userSnap.exists) continue;
    const targetUser = userSnap.data() as UserDocument;
    if (targetUser.accountStatus !== 'ACTIVE' || targetUser.blockedUids?.includes(callerUid)) continue;

    const matchedCriteria: string[] = [];
    const unmatchedCriteria: string[] = [];

    if (prefs) {
      if (p.age >= prefs.ageMin && p.age <= prefs.ageMax) matchedCriteria.push('Age within preferred range');
      else unmatchedCriteria.push('Age outside preferred range');

      if (p.heightCm >= prefs.heightMinCm && p.heightCm <= prefs.heightMaxCm) {
        matchedCriteria.push('Height within preferred range');
      } else {
        unmatchedCriteria.push('Height outside preferred range');
      }

      if (p.annualSalaryInr >= prefs.minAnnualSalaryInr) matchedCriteria.push('Meets annual salary preference');
      else unmatchedCriteria.push('Below preferred minimum salary');

      if (prefs.preferredLocations?.length) {
        const locMatch = prefs.preferredLocations.some(
          (l) =>
            p.workLocation.toLowerCase().includes(l.toLowerCase()) ||
            p.nativeDistrict.toLowerCase().includes(l.toLowerCase())
        );
        if (locMatch) matchedCriteria.push('Location aligned');
        else unmatchedCriteria.push('Different work/native location');
      }

      if (prefs.preferredRasis?.length) {
        if (prefs.preferredRasis.includes(p.rasi)) matchedCriteria.push('Preferred Rasi match');
        else unmatchedCriteria.push('Different Rasi from stated preference');
      }
    }

    const totalChecks = matchedCriteria.length + unmatchedCriteria.length;
    const preferenceMatchPercent =
      totalChecks > 0 ? Math.round((matchedCriteria.length / totalChecks) * 100) : null;

    recommendations.push({
      profile: sanitizeForMemberDiscovery(p),
      preferenceMatchPercent,
      matchedCriteria,
      unmatchedCriteria,
    });
  }

  recommendations.sort((a, b) => (b.preferenceMatchPercent ?? 0) - (a.preferenceMatchPercent ?? 0));

  return {
    items: recommendations.slice(0, limit),
    poruthamRulesConfigured,
    missingBusinessRulesNote: poruthamRulesConfigured
      ? null
      : 'Traditional Porutham compatibility rules are not yet configured in appSettings/horoscopeRules; rankings reflect stated partner preference alignment only.',
    disclaimer:
      'Compatibility insights are informational guidance based on member preferences and do not guarantee marital success.',
  };
}

export function getFilterOptionsHandler() {
  return {
    employmentTypes: ['PRIVATE', 'GOVERNMENT', 'BUSINESS', 'SELF_EMPLOYED', 'NOT_WORKING'],
    familyTypes: ['NUCLEAR', 'JOINT'],
    familyStatuses: ['MIDDLE_CLASS', 'UPPER_MIDDLE', 'AFFLUENT', 'TRADITIONAL'],
    familyValues: ['TRADITIONAL', 'MODERATE', 'LIBERAL'],
    doshamOptions: ['NO_DOSHAM', 'CHEVVAI', 'RAHU_KETU', 'ANY', 'NOT_SPECIFIED'],
    sortOptions: ['RECENTLY_JOINED', 'RECENTLY_UPDATED', 'AGE_ASC', 'AGE_DESC'],
  };
}

export async function toggleShortlistHandler(callerUid: string, rawInput: unknown) {
  const caller = await assertActiveSearchCaller(callerUid);
  const parsed = toggleShortlistSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid targetUid and action are required.');
  }
  const { targetUid, action } = parsed.data;

  if (targetUid === callerUid) {
    throw new HttpsError('invalid-argument', 'Members cannot shortlist their own profile.');
  }

  const docId = `${callerUid}_${targetUid}`;
  const favRef = adminDb.collection(COLLECTIONS.FAVOURITES).doc(docId);

  if (action === 'REMOVE') {
    await favRef.delete();
    return { ok: true, shortlisted: false, targetUid };
  }

  const check = await isTargetDiscoverableAndUnblocked(caller, targetUid);
  if (!check.ok) {
    throw new HttpsError('permission-denied', 'Cannot shortlist an unavailable or blocked profile.');
  }

  // Deterministic docId `${callerUid}_${targetUid}` guarantees no duplicate shortlist rows
  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(favRef);
    if (!snap.exists) {
      tx.set(favRef, {
        id: docId,
        uid: callerUid,
        targetUid,
        createdAt: FieldValue.serverTimestamp(),
      });
    }
  });

  return { ok: true, shortlisted: true, targetUid };
}

export async function getShortlistedProfilesHandler(callerUid: string) {
  const caller = await assertActiveSearchCaller(callerUid);
  const favSnap = await adminDb
    .collection(COLLECTIONS.FAVOURITES)
    .where('uid', '==', callerUid)
    .get();

  const items: MemberDiscoveryProfile[] = [];
  for (const favDoc of favSnap.docs) {
    const targetUid = String(favDoc.data().targetUid ?? '');
    if (!targetUid) continue;
    const check = await isTargetDiscoverableAndUnblocked(caller, targetUid);
    if (check.ok && check.profile) {
      items.push(sanitizeForMemberDiscovery(check.profile, { shortlisted: true }));
    }
  }

  return { items };
}

export async function recordProfileInterestHandler(callerUid: string, rawInput: unknown) {
  const caller = await assertActiveSearchCaller(callerUid);
  const parsed = recordInterestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }
  const { targetUid, note } = parsed.data;
  if (targetUid === callerUid) {
    throw new HttpsError('invalid-argument', 'Members cannot record interest in their own profile.');
  }

  const check = await isTargetDiscoverableAndUnblocked(caller, targetUid);
  if (!check.ok || !check.profile) {
    throw new HttpsError('permission-denied', 'Target profile is unavailable or blocked.');
  }

  const docId = `${callerUid}_${targetUid}`;
  const ref = adminDb.collection('profileInterests').doc(docId);

  const result = await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) {
      return { alreadyRecorded: true };
    }
    tx.set(ref, {
      id: docId,
      uid: callerUid,
      targetUid,
      targetMatrimonyId: check.profile!.matrimonyId,
      note: note ?? '',
      createdAt: FieldValue.serverTimestamp(),
    });
    return { alreadyRecorded: false };
  });

  return { ok: true, targetUid, ...result };
}
