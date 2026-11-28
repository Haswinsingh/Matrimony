import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { adminDb, adminStorage, FieldValue } from '../config/firebase';
import { COLLECTIONS, MATRIMONY_ID_CONFIG } from '../config/constants';
import { writeAuditLog } from '../utils/audit';
import type {
  HoroscopeDetailsDocument,
  PartnerPreferencesDocument,
  ProfilePrivateDocument,
  ProfileStatus,
  PublicProfileDocument,
  UserDocument,
} from '../types/domain';

export function calculateAgeFromDob(dobStr: string): number {
  if (!dobStr) return 0;
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

export function formatHeightLabel(cm: number): string {
  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}'${inches}" (${cm} cm)`;
}

export function buildSearchKeywords(parts: Array<string | null | undefined>): string[] {
  const tokens = new Set<string>();
  for (const part of parts) {
    if (!part) continue;
    const words = part
      .toLowerCase()
      .split(/[\s,./-]+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 2);
    for (const w of words) tokens.add(w);
  }
  return Array.from(tokens).slice(0, 40);
}

const horoscopeHouseSchema = z.object({
  houseIndex: z.number().int().min(0).max(11),
  planets: z.array(z.string().trim().min(1).max(16)).max(11),
});

export const fullRegistrationSchema = z.object({
  step1: z.object({
    memberRole: z.enum(['BRIDE', 'GROOM']),
    fullName: z.string().trim().min(2).max(100),
    gender: z.enum(['FEMALE', 'MALE']),
    dob: z.string().refine((v) => calculateAgeFromDob(v) >= 18, {
      message: 'Member must be at least 18 years old',
    }),
    heightCm: z.coerce.number().min(140).max(210),
    religion: z.string().trim().min(2).max(60),
    community: z.string().trim().min(2).max(60),
    caste: z.string().trim().min(1).max(80),
    maritalStatus: z.enum(['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'AWAITING_DIVORCE']),
    nativePlace: z.string().trim().min(2).max(100),
    nativeDistrict: z.string().trim().min(2).max(80),
    currentLocation: z.string().trim().min(2).max(100),
    mobileNumber: z.string().trim().regex(/^[6-9]\d{9}$/, 'Invalid 10-digit Indian mobile number'),
    email: z.string().trim().email(),
  }),
  step2: z.object({
    qualification: z.string().trim().min(2).max(120),
    educationLevel: z.enum([
      'DIPLOMA',
      'BACHELORS',
      'MASTERS',
      'DOCTORATE',
      'PROFESSIONAL',
      'OTHER',
    ]),
    institution: z.string().trim().min(2).max(150),
    occupation: z.string().trim().min(2).max(120),
    company: z.string().trim().min(2).max(120),
    monthlySalaryInr: z.coerce.number().min(0).max(100000000),
    annualSalaryInr: z.coerce.number().min(0).max(1000000000),
    workLocation: z.string().trim().min(2).max(100),
  }),
  step3: z.object({
    fatherName: z.string().trim().min(2).max(100),
    fatherOccupation: z.string().trim().min(2).max(100),
    motherName: z.string().trim().min(2).max(100),
    motherOccupation: z.string().trim().min(2).max(100),
    brothersCount: z.coerce.number().int().min(0).max(15),
    brothersMarried: z.coerce.number().int().min(0).max(15),
    sistersCount: z.coerce.number().int().min(0).max(15),
    sistersMarried: z.coerce.number().int().min(0).max(15),
    familyBackground: z.string().trim().min(3).max(200),
    familyAddress: z.string().trim().min(5).max(400),
    familyIncomeInr: z.coerce.number().min(0).max(1000000000).optional(),
  }),
  step4: z.object({
    rasi: z.string().trim().min(2).max(40),
    nakshatra: z.string().trim().min(2).max(40),
    lagnam: z.string().trim().min(2).max(40),
    gothram: z.string().trim().min(1).max(60),
    birthDate: z.string().trim().min(4).max(20),
    birthTime: z.string().trim().min(2).max(20),
    birthPlace: z.string().trim().min(2).max(100),
    rasiChart: z.array(horoscopeHouseSchema).length(12).optional(),
    navamsamChart: z.array(horoscopeHouseSchema).length(12).optional(),
    horoscopeDocPath: z.string().trim().max(300).nullable().optional(),
  }),
  step5: z.object({
    mainPhotoUrl: z.string().url('Main profile photo upload is required'),
    mainPhotoPath: z.string().trim().max(300).optional(),
    additionalPhotoUrls: z.array(z.string().url()).max(4).default([]),
    additionalPhotoPaths: z.array(z.string().trim().max(300)).max(4).optional(),
  }),
  step6: z.object({
    ageMin: z.coerce.number().int().min(18).max(70),
    ageMax: z.coerce.number().int().min(18).max(75),
    heightMinCm: z.coerce.number().min(140).max(210),
    heightMaxCm: z.coerce.number().min(140).max(210),
    preferredEducation: z.string().trim().min(2).max(150),
    preferredOccupation: z.string().trim().min(2).max(150),
    minAnnualSalaryInr: z.coerce.number().min(0).max(1000000000),
    preferredLocation: z.string().trim().min(2).max(200),
    preferredRasi: z.string().trim().max(100).optional(),
    preferredNakshatra: z.string().trim().max(100).optional(),
    familyPreferences: z.string().trim().min(3).max(400),
  }),
});

export const draftRegistrationSchema = z.object({
  registrationStep: z.coerce.number().int().min(1).max(8).default(1),
  step1: fullRegistrationSchema.shape.step1.partial().optional(),
  step2: fullRegistrationSchema.shape.step2.partial().optional(),
  step3: fullRegistrationSchema.shape.step3.partial().optional(),
  step4: fullRegistrationSchema.shape.step4.partial().optional(),
  step5: z
    .object({
      mainPhotoUrl: z.string().url().nullable().optional(),
      mainPhotoPath: z.string().trim().max(300).nullable().optional(),
      additionalPhotoUrls: z.array(z.string().url()).max(4).optional(),
      additionalPhotoPaths: z.array(z.string().trim().max(300)).max(4).optional(),
    })
    .optional(),
  step6: fullRegistrationSchema.shape.step6.partial().optional(),
});

export const updateProfileSchema = z.object({
  step1: fullRegistrationSchema.shape.step1.partial().optional(),
  step2: fullRegistrationSchema.shape.step2.partial().optional(),
  step3: fullRegistrationSchema.shape.step3.partial().optional(),
  step4: fullRegistrationSchema.shape.step4.partial().optional(),
  step5: z
    .object({
      mainPhotoUrl: z.string().url().nullable().optional(),
      mainPhotoPath: z.string().trim().max(300).nullable().optional(),
      additionalPhotoUrls: z.array(z.string().url()).max(4).optional(),
      additionalPhotoPaths: z.array(z.string().trim().max(300)).max(4).optional(),
    })
    .optional(),
  step6: fullRegistrationSchema.shape.step6.partial().optional(),
  isDiscoverable: z.boolean().optional(),
  contactVisibility: z.enum(['ON_REQUEST', 'HIDDEN']).optional(),
  allowWhatsAppOnAccept: z.boolean().optional(),
});

const ALLOWED_MEMBER_PROFILE_STATUSES_FOR_SUBMIT: ProfileStatus[] = ['DRAFT', 'REJECTED'];

/**
 * Generates a guaranteed unique Matrimony ID inside an active Firestore transaction
 * using an atomic sequence counter (`counters/matrimonyIdSeq`).
 * Format: TM{YYYY}{5-digit zero-padded sequence}, e.g., TM202600001.
 */
export async function allocateMatrimonyIdInTransaction(
  tx: FirebaseFirestore.Transaction,
  uid: string
): Promise<string> {
  const profileRef = adminDb.collection(COLLECTIONS.PROFILES).doc(uid);
  const profileSnap = await tx.get(profileRef);
  if (profileSnap.exists) {
    const existingId = (profileSnap.data() as PublicProfileDocument).matrimonyId;
    if (existingId) {
      return existingId;
    }
  }

  const counterRef = adminDb.collection(COLLECTIONS.COUNTERS).doc(MATRIMONY_ID_CONFIG.COUNTER_DOC);
  const counterSnap = await tx.get(counterRef);
  const currentSeq = counterSnap.exists ? Number(counterSnap.data()?.seq ?? 0) : 0;
  const nextSeq = currentSeq + 1;
  const year = new Date().getFullYear();
  const formattedId = `${MATRIMONY_ID_CONFIG.PREFIX}${year}${String(nextSeq).padStart(5, '0')}`;

  tx.set(
    counterRef,
    {
      seq: nextSeq,
      lastIssuedId: formattedId,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  return formattedId;
}

async function assertActiveMemberAccount(uid: string): Promise<UserDocument> {
  const userSnap = await adminDb.collection(COLLECTIONS.USERS).doc(uid).get();
  if (!userSnap.exists) {
    throw new HttpsError('failed-precondition', 'Member account must be initialized first.');
  }
  const userData = userSnap.data() as UserDocument;
  if (userData.accountStatus !== 'ACTIVE') {
    throw new HttpsError('permission-denied', 'Account is not active.');
  }
  if (userData.role !== 'BRIDE' && userData.role !== 'GROOM') {
    throw new HttpsError('permission-denied', 'Only BRIDE or GROOM members may manage profiles.');
  }
  return userData;
}

function assertOwnedStoragePath(uid: string, storagePath: string | null | undefined, prefix: string) {
  if (!storagePath) return;
  if (storagePath.includes('..') || storagePath.includes('\\')) {
    throw new HttpsError('invalid-argument', 'Invalid storage path characters.');
  }
  const expectedPrefix = `${prefix}/${uid}/`;
  if (!storagePath.startsWith(expectedPrefix)) {
    throw new HttpsError('permission-denied', `Invalid storage path ownership for ${prefix}.`);
  }
}

export async function saveRegistrationDraftHandler(uid: string, rawInput: unknown) {
  const userDoc = await assertActiveMemberAccount(uid);
  const parsed = draftRegistrationSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid draft payload.');
  }
  const input = parsed.data;
  assertOwnedStoragePath(uid, input.step4?.horoscopeDocPath, 'horoscopes');
  assertOwnedStoragePath(uid, input.step5?.mainPhotoPath, 'profile-photos');
  for (const extraPath of input.step5?.additionalPhotoPaths ?? []) {
    assertOwnedStoragePath(uid, extraPath, 'profile-photos');
  }

  const profileRef = adminDb.collection(COLLECTIONS.PROFILES).doc(uid);
  const privateRef = adminDb.collection(COLLECTIONS.PROFILE_PRIVATE).doc(uid);
  const prefRef = adminDb.collection(COLLECTIONS.PARTNER_PREFERENCES).doc(uid);
  const horoRef = adminDb.collection(COLLECTIONS.HOROSCOPE_DETAILS).doc(uid);

  await adminDb.runTransaction(async (tx) => {
    const profileSnap = await tx.get(profileRef);
    const existing = profileSnap.exists ? (profileSnap.data() as PublicProfileDocument) : null;

    if (existing && !['DRAFT', 'REJECTED'].includes(existing.status)) {
      throw new HttpsError(
        'failed-precondition',
        `Cannot overwrite registration draft while profile status is ${existing.status}.`
      );
    }

    const memberRole = userDoc.role as 'BRIDE' | 'GROOM';
    const dob = input.step1?.dob ?? '';
    const age = dob ? calculateAgeFromDob(dob) : (existing?.age ?? 0);
    const heightCm = input.step1?.heightCm ?? existing?.heightCm ?? 165;

    tx.set(
      profileRef,
      {
        uid,
        matrimonyId: existing?.matrimonyId ?? null,
        role: memberRole,
        gender: memberRole === 'BRIDE' ? 'FEMALE' : 'MALE',
        status: existing?.status === 'REJECTED' ? 'REJECTED' : 'DRAFT',
        isDiscoverable: false,
        isVerified: false,
        verificationBadge: 'NONE',
        registrationStep: input.registrationStep,
        rejectionReason: existing?.rejectionReason ?? null,

        fullName: input.step1?.fullName ?? existing?.fullName ?? '',
        dobYearMonth: dob ? dob.slice(0, 7) : (existing?.dobYearMonth ?? ''),
        age,
        heightCm,
        heightLabel: formatHeightLabel(heightCm),
        religion: input.step1?.religion ?? existing?.religion ?? 'Hindu',
        community: input.step1?.community ?? existing?.community ?? 'Tamil',
        caste: input.step1?.caste ?? existing?.caste ?? '',
        maritalStatus: input.step1?.maritalStatus ?? existing?.maritalStatus ?? 'NEVER_MARRIED',
        nativePlace: input.step1?.nativePlace ?? existing?.nativePlace ?? '',
        nativeDistrict: input.step1?.nativeDistrict ?? existing?.nativeDistrict ?? '',
        currentLocation: input.step1?.currentLocation ?? existing?.currentLocation ?? '',
        currentCity: input.step1?.currentLocation ?? existing?.currentCity ?? '',

        qualification: input.step2?.qualification ?? existing?.qualification ?? '',
        educationLevel: input.step2?.educationLevel ?? existing?.educationLevel ?? 'BACHELORS',
        institution: input.step2?.institution ?? existing?.institution ?? '',
        occupation: input.step2?.occupation ?? existing?.occupation ?? '',
        occupationCategory: input.step2?.occupation ?? existing?.occupationCategory ?? '',
        company: input.step2?.company ?? existing?.company ?? '',
        monthlySalaryInr: input.step2?.monthlySalaryInr ?? existing?.monthlySalaryInr ?? 0,
        annualSalaryInr: input.step2?.annualSalaryInr ?? existing?.annualSalaryInr ?? 0,
        workLocation: input.step2?.workLocation ?? existing?.workLocation ?? '',

        fatherOccupation: input.step3?.fatherOccupation ?? existing?.fatherOccupation ?? '',
        motherOccupation: input.step3?.motherOccupation ?? existing?.motherOccupation ?? '',
        brothersCount: input.step3?.brothersCount ?? existing?.brothersCount ?? 0,
        brothersMarried: input.step3?.brothersMarried ?? existing?.brothersMarried ?? 0,
        sistersCount: input.step3?.sistersCount ?? existing?.sistersCount ?? 0,
        sistersMarried: input.step3?.sistersMarried ?? existing?.sistersMarried ?? 0,
        familyBackground: input.step3?.familyBackground ?? existing?.familyBackground ?? '',

        rasi: input.step4?.rasi ?? existing?.rasi ?? '',
        nakshatra: input.step4?.nakshatra ?? existing?.nakshatra ?? '',
        lagnam: input.step4?.lagnam ?? existing?.lagnam ?? '',
        gothram: input.step4?.gothram ?? existing?.gothram ?? '',
        hasHoroscopeDoc: Boolean(input.step4?.horoscopeDocPath ?? existing?.hasHoroscopeDoc),

        mainPhotoUrl: input.step5?.mainPhotoUrl ?? existing?.mainPhotoUrl ?? null,
        additionalPhotoUrls: input.step5?.additionalPhotoUrls ?? existing?.additionalPhotoUrls ?? [],

        searchKeywords: buildSearchKeywords([
          input.step1?.fullName ?? existing?.fullName,
          input.step1?.nativeDistrict ?? existing?.nativeDistrict,
          input.step2?.occupation ?? existing?.occupation,
          input.step2?.workLocation ?? existing?.workLocation,
        ]),
        matrimonyIdNormalized: existing?.matrimonyId ? existing.matrimonyId.toLowerCase() : null,
        paymentStatus: existing?.paymentStatus ?? 'UNPAID',
        submittedAt: existing?.submittedAt ?? null,
        approvedAt: existing?.approvedAt ?? null,
        approvedBy: existing?.approvedBy ?? null,
        createdAt: existing?.createdAt ?? FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(
      privateRef,
      {
        uid,
        ...(input.step1?.mobileNumber !== undefined ? { mobileNumber: input.step1.mobileNumber } : {}),
        ...(input.step1?.email !== undefined ? { email: input.step1.email } : {}),
        ...(dob ? { exactDob: dob } : {}),
        ...(input.step3?.fatherName !== undefined ? { fatherName: input.step3.fatherName } : {}),
        ...(input.step3?.motherName !== undefined ? { motherName: input.step3.motherName } : {}),
        ...(input.step3?.familyAddress !== undefined ? { familyAddress: input.step3.familyAddress } : {}),
        ...(input.step3?.familyIncomeInr !== undefined ? { familyIncomeInr: input.step3.familyIncomeInr } : {}),
        contactVisibility: 'ON_REQUEST',
        allowWhatsAppOnAccept: true,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    if (input.step6) {
      tx.set(
        prefRef,
        {
          uid,
          ...(input.step6.ageMin !== undefined ? { ageMin: input.step6.ageMin } : {}),
          ...(input.step6.ageMax !== undefined ? { ageMax: input.step6.ageMax } : {}),
          ...(input.step6.heightMinCm !== undefined ? { heightMinCm: input.step6.heightMinCm } : {}),
          ...(input.step6.heightMaxCm !== undefined ? { heightMaxCm: input.step6.heightMaxCm } : {}),
          ...(input.step6.preferredEducation !== undefined
            ? { preferredEducationLevels: ['BACHELORS'], preferredEducationText: input.step6.preferredEducation }
            : {}),
          ...(input.step6.preferredOccupation !== undefined
            ? { preferredOccupations: [input.step6.preferredOccupation] }
            : {}),
          ...(input.step6.minAnnualSalaryInr !== undefined
            ? { minAnnualSalaryInr: input.step6.minAnnualSalaryInr }
            : {}),
          ...(input.step6.preferredLocation !== undefined
            ? { preferredLocations: [input.step6.preferredLocation] }
            : {}),
          ...(input.step6.preferredRasi !== undefined
            ? { preferredRasis: input.step6.preferredRasi ? [input.step6.preferredRasi] : [] }
            : {}),
          ...(input.step6.preferredNakshatra !== undefined
            ? { preferredNakshatras: input.step6.preferredNakshatra ? [input.step6.preferredNakshatra] : [] }
            : {}),
          ...(input.step6.familyPreferences !== undefined
            ? { familyPreferences: input.step6.familyPreferences }
            : {}),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }

    if (input.step4) {
      tx.set(
        horoRef,
        {
          uid,
          ...(input.step4.rasi !== undefined ? { rasi: input.step4.rasi } : {}),
          ...(input.step4.nakshatra !== undefined ? { nakshatra: input.step4.nakshatra } : {}),
          ...(input.step4.lagnam !== undefined ? { lagnam: input.step4.lagnam } : {}),
          ...(input.step4.gothram !== undefined ? { gothram: input.step4.gothram } : {}),
          ...(input.step4.birthDate !== undefined ? { birthDate: input.step4.birthDate } : {}),
          ...(input.step4.birthTime !== undefined ? { birthTime: input.step4.birthTime } : {}),
          ...(input.step4.birthPlace !== undefined ? { birthPlace: input.step4.birthPlace } : {}),
          ...(input.step4.rasiChart !== undefined ? { rasiChart: input.step4.rasiChart } : {}),
          ...(input.step4.navamsamChart !== undefined ? { navamsamChart: input.step4.navamsamChart } : {}),
          horoscopeDocUrl: null,
          ...(input.step4.horoscopeDocPath !== undefined
            ? { horoscopeDocPath: input.step4.horoscopeDocPath }
            : {}),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
  });

  return { ok: true, uid, status: 'DRAFT' as const };
}

export async function getRegistrationDraftHandler(uid: string) {
  await assertActiveMemberAccount(uid);
  const [profileSnap, privateSnap, prefSnap, horoSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.PROFILES).doc(uid).get(),
    adminDb.collection(COLLECTIONS.PROFILE_PRIVATE).doc(uid).get(),
    adminDb.collection(COLLECTIONS.PARTNER_PREFERENCES).doc(uid).get(),
    adminDb.collection(COLLECTIONS.HOROSCOPE_DETAILS).doc(uid).get(),
  ]);

  if (!profileSnap.exists) {
    return { exists: false, profile: null, profilePrivate: null, partnerPreferences: null, horoscopeDetails: null };
  }

  return {
    exists: true,
    profile: profileSnap.data() as PublicProfileDocument,
    profilePrivate: privateSnap.exists ? (privateSnap.data() as ProfilePrivateDocument) : null,
    partnerPreferences: prefSnap.exists ? (prefSnap.data() as PartnerPreferencesDocument) : null,
    horoscopeDetails: horoSnap.exists ? (horoSnap.data() as HoroscopeDetailsDocument) : null,
  };
}

export async function deleteRegistrationDraftHandler(uid: string) {
  await assertActiveMemberAccount(uid);
  const profileRef = adminDb.collection(COLLECTIONS.PROFILES).doc(uid);

  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(profileRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'No draft found to delete.');
    }
    const profile = snap.data() as PublicProfileDocument;
    if (profile.status !== 'DRAFT' || profile.paymentStatus === 'PAID' || profile.matrimonyId) {
      throw new HttpsError(
        'failed-precondition',
        'Only unpaid DRAFT registrations without a Matrimony ID can be deleted.'
      );
    }

    tx.delete(profileRef);
    tx.delete(adminDb.collection(COLLECTIONS.PROFILE_PRIVATE).doc(uid));
    tx.delete(adminDb.collection(COLLECTIONS.PARTNER_PREFERENCES).doc(uid));
    tx.delete(adminDb.collection(COLLECTIONS.HOROSCOPE_DETAILS).doc(uid));
  });

  await writeAuditLog({
    actorUid: uid,
    actorRole: 'BRIDE',
    action: 'REGISTRATION_DRAFT_DELETED',
    targetCollection: COLLECTIONS.PROFILES,
    targetId: uid,
  });

  return { ok: true };
}

export async function submitRegistrationHandler(uid: string, rawInput: unknown) {
  const userDoc = await assertActiveMemberAccount(uid);
  const parsed = fullRegistrationSchema.safeParse(rawInput);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new HttpsError('invalid-argument', `Registration validation failed: ${details}`);
  }
  const input = parsed.data;
  assertOwnedStoragePath(uid, input.step4.horoscopeDocPath, 'horoscopes');
  assertOwnedStoragePath(uid, input.step5.mainPhotoPath, 'profile-photos');
  for (const extraPath of input.step5.additionalPhotoPaths ?? []) {
    assertOwnedStoragePath(uid, extraPath, 'profile-photos');
  }

  if (input.step6.ageMin > input.step6.ageMax) {
    throw new HttpsError('invalid-argument', 'Preferred minimum age cannot exceed maximum age.');
  }
  if (input.step6.heightMinCm > input.step6.heightMaxCm) {
    throw new HttpsError('invalid-argument', 'Preferred minimum height cannot exceed maximum height.');
  }

  const profileRef = adminDb.collection(COLLECTIONS.PROFILES).doc(uid);
  const privateRef = adminDb.collection(COLLECTIONS.PROFILE_PRIVATE).doc(uid);
  const prefRef = adminDb.collection(COLLECTIONS.PARTNER_PREFERENCES).doc(uid);
  const horoRef = adminDb.collection(COLLECTIONS.HOROSCOPE_DETAILS).doc(uid);

  const memberRole = userDoc.role as 'BRIDE' | 'GROOM';
  let nextStatus: ProfileStatus = 'PENDING_PAYMENT';
  let matrimonyId: string | null = null;

  await adminDb.runTransaction(async (tx) => {
    const profileSnap = await tx.get(profileRef);
    const existing = profileSnap.exists ? (profileSnap.data() as PublicProfileDocument) : null;

    if (existing && !ALLOWED_MEMBER_PROFILE_STATUSES_FOR_SUBMIT.includes(existing.status)) {
      throw new HttpsError(
        'already-exists',
        `Registration already submitted (current status: ${existing.status}).`
      );
    }

    // If user previously paid and was REJECTED, resubmission enters PENDING_APPROVAL directly;
    // otherwise registration awaits ₹100 Razorpay payment verification (PENDING_PAYMENT).
    if (existing?.paymentStatus === 'PAID' && existing.matrimonyId) {
      nextStatus = 'PENDING_APPROVAL';
      matrimonyId = existing.matrimonyId;
    } else {
      nextStatus = 'PENDING_PAYMENT';
      matrimonyId = null;
    }

    const age = calculateAgeFromDob(input.step1.dob);

    tx.set(profileRef, {
      uid,
      matrimonyId,
      role: memberRole,
      gender: memberRole === 'BRIDE' ? 'FEMALE' : 'MALE',
      status: nextStatus,
      isDiscoverable: false,
      isVerified: false,
      verificationBadge: 'NONE',
      registrationStep: 7,
      rejectionReason: null,

      fullName: input.step1.fullName,
      dobYearMonth: input.step1.dob.slice(0, 7),
      age,
      heightCm: input.step1.heightCm,
      heightLabel: formatHeightLabel(input.step1.heightCm),
      religion: input.step1.religion,
      community: input.step1.community,
      caste: input.step1.caste,
      maritalStatus: input.step1.maritalStatus,
      nativePlace: input.step1.nativePlace,
      nativeDistrict: input.step1.nativeDistrict,
      currentLocation: input.step1.currentLocation,
      currentCity: input.step1.currentLocation,

      qualification: input.step2.qualification,
      educationLevel: input.step2.educationLevel,
      institution: input.step2.institution,
      occupation: input.step2.occupation,
      occupationCategory: input.step2.occupation,
      company: input.step2.company,
      monthlySalaryInr: input.step2.monthlySalaryInr,
      annualSalaryInr: input.step2.annualSalaryInr,
      workLocation: input.step2.workLocation,

      fatherOccupation: input.step3.fatherOccupation,
      motherOccupation: input.step3.motherOccupation,
      brothersCount: input.step3.brothersCount,
      brothersMarried: input.step3.brothersMarried,
      sistersCount: input.step3.sistersCount,
      sistersMarried: input.step3.sistersMarried,
      familyBackground: input.step3.familyBackground,

      rasi: input.step4.rasi,
      nakshatra: input.step4.nakshatra,
      lagnam: input.step4.lagnam,
      gothram: input.step4.gothram,
      hasHoroscopeDoc: Boolean(input.step4.horoscopeDocPath),

      mainPhotoUrl: input.step5.mainPhotoUrl,
      additionalPhotoUrls: input.step5.additionalPhotoUrls,

      searchKeywords: buildSearchKeywords([
        input.step1.fullName,
        input.step1.nativePlace,
        input.step1.nativeDistrict,
        input.step2.occupation,
        input.step2.workLocation,
        input.step4.rasi,
        input.step4.nakshatra,
      ]),
      matrimonyIdNormalized: matrimonyId ? matrimonyId.toLowerCase() : null,

      paymentStatus: existing?.paymentStatus ?? 'UNPAID',
      submittedAt: FieldValue.serverTimestamp(),
      approvedAt: null,
      approvedBy: null,
      createdAt: existing?.createdAt ?? FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.set(privateRef, {
      uid,
      mobileNumber: input.step1.mobileNumber,
      whatsappNumber: input.step1.mobileNumber,
      email: input.step1.email,
      exactDob: input.step1.dob,
      fatherName: input.step3.fatherName,
      motherName: input.step3.motherName,
      familyAddress: input.step3.familyAddress,
      familyIncomeInr: input.step3.familyIncomeInr ?? null,
      contactVisibility: 'ON_REQUEST',
      allowWhatsAppOnAccept: true,
      horoscopePrivateNotes: null,
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.set(prefRef, {
      uid,
      ageMin: input.step6.ageMin,
      ageMax: input.step6.ageMax,
      heightMinCm: input.step6.heightMinCm,
      heightMaxCm: input.step6.heightMaxCm,
      preferredEducationLevels: [input.step2.educationLevel],
      preferredEducationText: input.step6.preferredEducation,
      preferredOccupations: [input.step6.preferredOccupation],
      minAnnualSalaryInr: input.step6.minAnnualSalaryInr,
      preferredLocations: [input.step6.preferredLocation],
      preferredRasis: input.step6.preferredRasi ? [input.step6.preferredRasi] : [],
      preferredNakshatras: input.step6.preferredNakshatra ? [input.step6.preferredNakshatra] : [],
      preferredMaritalStatuses: ['NEVER_MARRIED'],
      familyPreferences: input.step6.familyPreferences,
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.set(horoRef, {
      uid,
      rasi: input.step4.rasi,
      nakshatra: input.step4.nakshatra,
      lagnam: input.step4.lagnam,
      gothram: input.step4.gothram,
      birthDate: input.step4.birthDate,
      birthTime: input.step4.birthTime,
      birthPlace: input.step4.birthPlace,
      rasiChart: input.step4.rasiChart ?? [],
      navamsamChart: input.step4.navamsamChart ?? [],
      horoscopeDocUrl: null,
      horoscopeDocPath: input.step4.horoscopeDocPath ?? null,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  await writeAuditLog({
    actorUid: uid,
    actorRole: memberRole,
    action: 'REGISTRATION_SUBMITTED',
    targetCollection: COLLECTIONS.PROFILES,
    targetId: uid,
    metadata: { nextStatus },
  });

  return {
    ok: true,
    uid,
    status: nextStatus,
    matrimonyId,
  };
}

export async function getMyProfileHandler(uid: string) {
  return getRegistrationDraftHandler(uid);
}

export async function getProfileStatusHandler(uid: string) {
  await assertActiveMemberAccount(uid);
  const snap = await adminDb.collection(COLLECTIONS.PROFILES).doc(uid).get();
  if (!snap.exists) {
    return {
      exists: false,
      status: 'DRAFT' as ProfileStatus,
      matrimonyId: null,
      paymentStatus: 'UNPAID' as const,
      isDiscoverable: false,
      isVerified: false,
      registrationStep: 1,
      rejectionReason: null,
    };
  }
  const p = snap.data() as PublicProfileDocument;
  return {
    exists: true,
    status: p.status,
    matrimonyId: p.matrimonyId,
    paymentStatus: p.paymentStatus,
    isDiscoverable: p.isDiscoverable,
    isVerified: p.isVerified,
    registrationStep: p.registrationStep,
    rejectionReason: p.rejectionReason,
  };
}

export async function updateMyProfileHandler(uid: string, rawInput: unknown) {
  const userDoc = await assertActiveMemberAccount(uid);
  const parsed = updateProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid profile update.');
  }
  const input = parsed.data;
  assertOwnedStoragePath(uid, input.step4?.horoscopeDocPath, 'horoscopes');
  assertOwnedStoragePath(uid, input.step5?.mainPhotoPath, 'profile-photos');
  for (const extraPath of input.step5?.additionalPhotoPaths ?? []) {
    assertOwnedStoragePath(uid, extraPath, 'profile-photos');
  }

  const profileRef = adminDb.collection(COLLECTIONS.PROFILES).doc(uid);
  const privateRef = adminDb.collection(COLLECTIONS.PROFILE_PRIVATE).doc(uid);

  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(profileRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Profile does not exist.');
    }
    const existing = snap.data() as PublicProfileDocument;
    if (existing.status === 'SUSPENDED') {
      throw new HttpsError('permission-denied', 'Suspended profiles cannot be edited.');
    }

    const canControlDiscovery = existing.status === 'APPROVED';
    const nextDiscoverable =
      input.isDiscoverable !== undefined && canControlDiscovery
        ? input.isDiscoverable
        : existing.isDiscoverable;

    const updates: Record<string, unknown> = {
      isDiscoverable: nextDiscoverable,
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (input.step1?.fullName) updates.fullName = input.step1.fullName;
    if (input.step1?.currentLocation) {
      updates.currentLocation = input.step1.currentLocation;
      updates.currentCity = input.step1.currentLocation;
    }
    if (input.step2) {
      if (input.step2.qualification) updates.qualification = input.step2.qualification;
      if (input.step2.occupation) updates.occupation = input.step2.occupation;
      if (input.step2.company) updates.company = input.step2.company;
      if (input.step2.workLocation) updates.workLocation = input.step2.workLocation;
      if (input.step2.annualSalaryInr !== undefined) updates.annualSalaryInr = input.step2.annualSalaryInr;
      if (input.step2.monthlySalaryInr !== undefined) updates.monthlySalaryInr = input.step2.monthlySalaryInr;
    }
    if (input.step5?.mainPhotoUrl) updates.mainPhotoUrl = input.step5.mainPhotoUrl;
    if (input.step5?.additionalPhotoUrls) updates.additionalPhotoUrls = input.step5.additionalPhotoUrls;

    tx.update(profileRef, updates);

    if (input.contactVisibility !== undefined || input.allowWhatsAppOnAccept !== undefined || input.step3?.familyAddress) {
      tx.set(
        privateRef,
        {
          ...(input.contactVisibility !== undefined ? { contactVisibility: input.contactVisibility } : {}),
          ...(input.allowWhatsAppOnAccept !== undefined ? { allowWhatsAppOnAccept: input.allowWhatsAppOnAccept } : {}),
          ...(input.step3?.familyAddress ? { familyAddress: input.step3.familyAddress } : {}),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
  });

  await writeAuditLog({
    actorUid: uid,
    actorRole: userDoc.role,
    action: 'PROFILE_UPDATED',
    targetCollection: COLLECTIONS.PROFILES,
    targetId: uid,
  });

  return { ok: true };
}

/**
 * Issues a short-lived (5 minute) signed read URL for private horoscope documents.
 * Never returns permanent public token URLs.
 */
export async function getHoroscopeAccessUrlHandler(
  callerUid: string,
  callerTokenRole: unknown,
  targetUidInput: unknown
): Promise<{ signedUrl: string; expiresInSeconds: number }> {
  const targetSchema = z.object({ targetUid: z.string().trim().min(4) });
  const parsed = targetSchema.safeParse(targetUidInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'A valid targetUid is required.');
  }
  const { targetUid } = parsed.data;

  const isOwner = callerUid === targetUid;
  const isClaimAdmin = callerTokenRole === 'ADMIN';

  if (isClaimAdmin) {
    const adminSnap = await adminDb.collection(COLLECTIONS.ADMINS).doc(callerUid).get();
    if (!adminSnap.exists || adminSnap.data()?.active !== true) {
      throw new HttpsError('permission-denied', 'Administrator account is inactive.');
    }
  } else if (!isOwner) {
    const callerUser = await assertActiveMemberAccount(callerUid);
    if (callerUser.blockedUids?.includes(targetUid)) {
      throw new HttpsError('permission-denied', 'Cannot access horoscope of a blocked user.');
    }

    const targetUserSnap = await adminDb.collection(COLLECTIONS.USERS).doc(targetUid).get();
    if (!targetUserSnap.exists) {
      throw new HttpsError('not-found', 'Target user not found.');
    }
    const targetUser = targetUserSnap.data() as UserDocument;
    if (targetUser.accountStatus !== 'ACTIVE' || targetUser.blockedUids?.includes(callerUid)) {
      throw new HttpsError('permission-denied', 'Horoscope access is restricted.');
    }

    // Require ACCEPTED contact request between caller and target
    const reqPairA = await adminDb
      .collection(COLLECTIONS.CONTACT_REQUESTS)
      .where('senderUid', '==', callerUid)
      .where('receiverUid', '==', targetUid)
      .where('status', '==', 'ACCEPTED')
      .limit(1)
      .get();

    const reqPairB = reqPairA.empty
      ? await adminDb
          .collection(COLLECTIONS.CONTACT_REQUESTS)
          .where('senderUid', '==', targetUid)
          .where('receiverUid', '==', callerUid)
          .where('status', '==', 'ACCEPTED')
          .limit(1)
          .get()
      : reqPairA;

    if (reqPairB.empty) {
      throw new HttpsError(
        'permission-denied',
        'Horoscope document access requires an accepted contact request.'
      );
    }
  } else {
    await assertActiveMemberAccount(callerUid);
  }

  const horoSnap = await adminDb.collection(COLLECTIONS.HOROSCOPE_DETAILS).doc(targetUid).get();
  if (!horoSnap.exists) {
    throw new HttpsError('not-found', 'Horoscope details not found.');
  }
  const horoData = horoSnap.data() as HoroscopeDetailsDocument;
  if (!horoData.horoscopeDocPath) {
    throw new HttpsError('not-found', 'No horoscope document uploaded.');
  }
  assertOwnedStoragePath(targetUid, horoData.horoscopeDocPath, 'horoscopes');

  const expiresInSeconds = 300;
  const [signedUrl] = await adminStorage
    .bucket()
    .file(horoData.horoscopeDocPath)
    .getSignedUrl({
      action: 'read',
      expires: Date.now() + expiresInSeconds * 1000,
    });

  return { signedUrl, expiresInSeconds };
}
