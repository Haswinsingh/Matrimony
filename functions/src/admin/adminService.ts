import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { adminDb, FieldValue } from '../config/firebase';
import { BILLING_DEFAULTS, COLLECTIONS } from '../config/constants';
import { writeAuditLog } from '../utils/audit';
import { updateAccountStatusHandler } from '../auth/authService';
import { getHoroscopeAccessUrlHandler } from '../profiles/profileService';
import type {
  AdminDocument,
  HoroscopeDetailsDocument,
  PartnerPreferencesDocument,
  PaymentDocument,
  ProfilePrivateDocument,
  ProfileStatus,
  PublicProfileDocument,
  UserDocument,
} from '../types/domain';

export const approvalsQuerySchema = z.object({
  status: z
    .enum([
      'ALL',
      'PENDING_APPROVAL',
      'APPROVED',
      'REJECTED',
      'PENDING_PAYMENT',
      'DRAFT',
      'SUSPENDED',
      'DEACTIVATED',
    ])
    .default('PENDING_APPROVAL'),
  role: z.enum(['ALL', 'BRIDE', 'GROOM']).default('ALL'),
  paymentStatus: z.enum(['ALL', 'PAID', 'UNPAID']).default('ALL'),
  search: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const approveProfileSchema = z.object({
  targetUid: z.string().trim().min(4),
});

export const rejectProfileSchema = z.object({
  targetUid: z.string().trim().min(4),
  reason: z.string().trim().min(5, 'A rejection reason (min 5 characters) is mandatory.').max(500),
});

export const membersQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
  phoneLookup: z.string().trim().regex(/^\d{10}$/).optional(),
  status: z.enum(['ALL', 'ACTIVE', 'SUSPENDED', 'DEACTIVATED']).default('ALL'),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const adminUpdateProfileSchema = z.object({
  targetUid: z.string().trim().min(4),
  reason: z.string().trim().min(4).max(300),
  updates: z.object({
    fullName: z.string().trim().min(2).max(100).optional(),
    qualification: z.string().trim().min(2).max(120).optional(),
    occupation: z.string().trim().min(2).max(120).optional(),
    workLocation: z.string().trim().min(2).max(100).optional(),
    nativeDistrict: z.string().trim().min(2).max(80).optional(),
    caste: z.string().trim().min(1).max(80).optional(),
  }),
});

export const updateComplaintSchema = z.object({
  reportId: z.string().trim().min(4),
  status: z.enum(['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED']),
  adminNotes: z.string().trim().min(3).max(500),
  suspendReportedUser: z.boolean().default(false),
});

export const updateSettingsSchema = z.object({
  registrationFeeInr: z.coerce.number().int().min(1).max(10000),
  minimumPoruthamScore: z.coerce.number().int().min(1).max(10),
  maintenanceMode: z.boolean().default(false),
});

export async function getAdminDashboardStatsHandler() {
  const [profilesSnap, paymentsSnap, reportsSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.PROFILES).get(),
    adminDb.collection(COLLECTIONS.PAYMENTS).where('status', '==', 'SUCCESS').get(),
    adminDb.collection(COLLECTIONS.REPORTS).where('status', 'in', ['OPEN', 'UNDER_REVIEW']).get(),
  ]);

  const profiles = profilesSnap.docs.map((d) => d.data() as PublicProfileDocument);
  const payments = paymentsSnap.docs.map((d) => d.data() as PaymentDocument);

  let totalBrides = 0;
  let totalGrooms = 0;
  let pendingApprovals = 0;
  let approvedMembers = 0;
  let rejectedMembers = 0;
  let suspendedMembers = 0;

  for (const p of profiles) {
    if (p.role === 'BRIDE') totalBrides += 1;
    if (p.role === 'GROOM') totalGrooms += 1;
    if (p.status === 'PENDING_APPROVAL') pendingApprovals += 1;
    if (p.status === 'APPROVED') approvedMembers += 1;
    if (p.status === 'REJECTED') rejectedMembers += 1;
    if (p.status === 'SUSPENDED') suspendedMembers += 1;
  }

  let totalRevenueInr = 0;
  for (const pay of payments) {
    totalRevenueInr += Number(pay.amountInr ?? 0);
  }

  const recentRegistrations = profiles
    .slice(0, 10)
    .map((p) => ({
      uid: p.uid,
      matrimonyId: p.matrimonyId,
      fullName: p.fullName,
      role: p.role,
      status: p.status,
      paymentStatus: p.paymentStatus,
      nativeDistrict: p.nativeDistrict,
    }));

  return {
    totalRegistrations: profiles.length,
    totalBrides,
    totalGrooms,
    pendingApprovals,
    approvedMembers,
    rejectedMembers,
    suspendedMembers,
    successfulPayments: payments.length,
    totalRevenueInr,
    openComplaints: reportsSnap.docs.length,
    recentRegistrations,
  };
}

export async function getPendingApprovalsHandler(rawQuery: unknown) {
  const parsed = approvalsQuerySchema.safeParse(rawQuery ?? {});
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid query.');
  }
  const { status, role, paymentStatus, search, limit, offset } = parsed.data;

  const snap = await adminDb.collection(COLLECTIONS.PROFILES).get();
  const all = snap.docs.map((d) => d.data() as PublicProfileDocument);
  const needle = search?.toLowerCase() ?? '';

  const filtered = all.filter((p) => {
    if (status !== 'ALL' && p.status !== status) return false;
    if (role !== 'ALL' && p.role !== role) return false;
    if (paymentStatus !== 'ALL' && p.paymentStatus !== paymentStatus) return false;
    if (!needle) return true;
    return (
      (p.matrimonyId ?? '').toLowerCase().includes(needle) ||
      p.fullName.toLowerCase().includes(needle) ||
      p.nativeDistrict.toLowerCase().includes(needle) ||
      p.occupation.toLowerCase().includes(needle)
    );
  });

  return {
    items: filtered.slice(offset, offset + limit),
    totalCount: filtered.length,
  };
}

export async function getAdminProfileDetailsHandler(adminUid: string, rawInput: unknown) {
  const parsed = approveProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }
  const { targetUid } = parsed.data;

  const [userSnap, profileSnap, privateSnap, prefSnap, horoSnap, paymentsSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.USERS).doc(targetUid).get(),
    adminDb.collection(COLLECTIONS.PROFILES).doc(targetUid).get(),
    adminDb.collection(COLLECTIONS.PROFILE_PRIVATE).doc(targetUid).get(),
    adminDb.collection(COLLECTIONS.PARTNER_PREFERENCES).doc(targetUid).get(),
    adminDb.collection(COLLECTIONS.HOROSCOPE_DETAILS).doc(targetUid).get(),
    adminDb.collection(COLLECTIONS.PAYMENTS).where('uid', '==', targetUid).get(),
  ]);

  if (!profileSnap.exists) {
    throw new HttpsError('not-found', 'Profile not found.');
  }

  const horoscope = horoSnap.exists ? (horoSnap.data() as HoroscopeDetailsDocument) : null;
  let horoscopeSignedUrl: string | null = null;
  if (horoscope?.horoscopeDocPath) {
    try {
      const access = await getHoroscopeAccessUrlHandler(adminUid, 'ADMIN', { targetUid });
      horoscopeSignedUrl = access.signedUrl;
    } catch {
      horoscopeSignedUrl = null;
    }
  }

  return {
    user: userSnap.exists ? (userSnap.data() as UserDocument) : null,
    profile: profileSnap.data() as PublicProfileDocument,
    profilePrivate: privateSnap.exists ? (privateSnap.data() as ProfilePrivateDocument) : null,
    partnerPreferences: prefSnap.exists ? (prefSnap.data() as PartnerPreferencesDocument) : null,
    horoscopeDetails: horoscope,
    horoscopeSignedUrl,
    payments: paymentsSnap.docs.map((d) => d.data() as PaymentDocument),
  };
}

export async function approveProfileHandler(
  adminUid: string,
  _adminDoc: AdminDocument,
  rawInput: unknown
) {
  const parsed = approveProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Valid targetUid is required.');
  }
  const { targetUid } = parsed.data;

  if (targetUid === adminUid) {
    throw new HttpsError('permission-denied', 'Administrators cannot approve their own profile.');
  }

  const userRef = adminDb.collection(COLLECTIONS.USERS).doc(targetUid);
  const profileRef = adminDb.collection(COLLECTIONS.PROFILES).doc(targetUid);
  const privateRef = adminDb.collection(COLLECTIONS.PROFILE_PRIVATE).doc(targetUid);

  // Verify independent captured payment record before running approval transaction
  const paymentsSnap = await adminDb
    .collection(COLLECTIONS.PAYMENTS)
    .where('uid', '==', targetUid)
    .where('status', '==', 'SUCCESS')
    .get();

  const verifiedPayment = paymentsSnap.docs
    .map((d) => d.data() as PaymentDocument)
    .find(
      (p) =>
        p.amountPaise >= BILLING_DEFAULTS.REGISTRATION_FEE_PAISE &&
        p.currency === 'INR' &&
        (p.razorpaySignatureVerified === true || p.webhookVerified === true)
    );

  if (!verifiedPayment) {
    throw new HttpsError(
      'failed-precondition',
      'Cannot approve profile without an independently verified and captured payment.'
    );
  }

  let approvedMatrimonyId = '';

  await adminDb.runTransaction(async (tx) => {
    const [userSnap, profileSnap, privateSnap] = await Promise.all([
      tx.get(userRef),
      tx.get(profileRef),
      tx.get(privateRef),
    ]);

    if (!userSnap.exists) {
      throw new HttpsError('failed-precondition', 'Member user record not found.');
    }
    const user = userSnap.data() as UserDocument;
    if (user.accountStatus !== 'ACTIVE') {
      throw new HttpsError('failed-precondition', 'Cannot approve a suspended or deactivated member.');
    }

    if (!profileSnap.exists) {
      throw new HttpsError('not-found', 'Member profile not found.');
    }
    const profile = profileSnap.data() as PublicProfileDocument;

    if (profile.status !== 'PENDING_APPROVAL') {
      throw new HttpsError(
        'failed-precondition',
        `Only PENDING_APPROVAL profiles can be approved (current status: ${profile.status}).`
      );
    }

    if (profile.paymentStatus !== 'PAID' || !profile.matrimonyId) {
      throw new HttpsError(
        'failed-precondition',
        'Profile paymentStatus must be PAID and Matrimony ID must be allocated.'
      );
    }

    if (
      !profile.fullName ||
      profile.age < 18 ||
      !profile.qualification ||
      !profile.occupation ||
      !profile.nativeDistrict ||
      !profile.rasi ||
      !profile.nakshatra ||
      !profile.mainPhotoUrl
    ) {
      throw new HttpsError(
        'failed-precondition',
        'Profile is missing required demographic, career, horoscope, or photo fields.'
      );
    }

    const priv = privateSnap.exists ? (privateSnap.data() as ProfilePrivateDocument) : null;
    const discoverableConsent = priv?.contactVisibility !== 'HIDDEN';
    approvedMatrimonyId = profile.matrimonyId;

    tx.update(profileRef, {
      status: 'APPROVED' as ProfileStatus,
      isDiscoverable: discoverableConsent,
      isVerified: true,
      verificationBadge: 'VERIFIED',
      rejectionReason: null,
      approvedAt: FieldValue.serverTimestamp(),
      approvedBy: adminUid,
      updatedAt: FieldValue.serverTimestamp(),
    });

    const notifRef = adminDb.collection(COLLECTIONS.NOTIFICATIONS).doc();
    tx.set(notifRef, {
      notificationId: notifRef.id,
      uid: targetUid,
      type: 'PROFILE_APPROVED',
      titleEn: `Profile Approved (${profile.matrimonyId})`,
      titleTa: `சுயவிவரம் அங்கீகரிக்கப்பட்டது (${profile.matrimonyId})`,
      bodyEn: 'Your Tamil Matrimony profile is now approved and live for matching.',
      bodyTa: 'உங்கள் திருமண சுயவிவரம் அங்கீகரிக்கப்பட்டு பொருத்தத் தேடலுக்கு வெளியிடப்பட்டது.',
      link: '/member/profile',
      read: false,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'PROFILE_APPROVED',
    targetCollection: COLLECTIONS.PROFILES,
    targetId: targetUid,
    metadata: { matrimonyId: approvedMatrimonyId, verifiedPaymentOrderId: verifiedPayment.razorpayOrderId },
  });

  return { ok: true, targetUid, matrimonyId: approvedMatrimonyId, status: 'APPROVED' as const };
}

export async function rejectProfileHandler(
  adminUid: string,
  _adminDoc: AdminDocument,
  rawInput: unknown
) {
  const parsed = rejectProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Rejection reason is required.');
  }
  const { targetUid, reason } = parsed.data;

  if (targetUid === adminUid) {
    throw new HttpsError('permission-denied', 'Administrators cannot reject their own profile.');
  }

  const profileRef = adminDb.collection(COLLECTIONS.PROFILES).doc(targetUid);
  let targetMatrimonyId: string | null = null;

  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(profileRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Profile not found.');
    }
    const profile = snap.data() as PublicProfileDocument;
    if (!['PENDING_APPROVAL', 'APPROVED'].includes(profile.status)) {
      throw new HttpsError(
        'failed-precondition',
        `Cannot reject profile in ${profile.status} status.`
      );
    }

    targetMatrimonyId = profile.matrimonyId;

    // Preserve paymentStatus and matrimonyId so paid members can correct & resubmit
    tx.update(profileRef, {
      status: 'REJECTED' as ProfileStatus,
      isDiscoverable: false,
      isVerified: false,
      verificationBadge: 'NONE',
      rejectionReason: reason,
      rejectedBy: adminUid,
      rejectedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const notifRef = adminDb.collection(COLLECTIONS.NOTIFICATIONS).doc();
    tx.set(notifRef, {
      notificationId: notifRef.id,
      uid: targetUid,
      type: 'PROFILE_REJECTED',
      titleEn: 'Profile Needs Corrections',
      titleTa: 'சுயவிவரத்தில் திருத்தம் தேவை',
      bodyEn: `Your profile was returned for updates: ${reason}`,
      bodyTa: `உங்கள் சுயவிவரத்தில் திருத்தம் தேவைப்படுகிறது: ${reason}`,
      link: '/member/edit-profile',
      read: false,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'PROFILE_REJECTED',
    targetCollection: COLLECTIONS.PROFILES,
    targetId: targetUid,
    metadata: { matrimonyId: targetMatrimonyId, reason },
  });

  return { ok: true, targetUid, status: 'REJECTED' as const, rejectionReason: reason };
}

export async function getAdminMembersHandler(rawQuery: unknown) {
  const parsed = membersQuerySchema.safeParse(rawQuery ?? {});
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid member query.');
  }
  const { search, phoneLookup, status, limit, offset } = parsed.data;

  // Authorized private phone lookup strictly on backend
  let phoneMatchedUid: string | null = null;
  if (phoneLookup) {
    const privSnap = await adminDb
      .collection(COLLECTIONS.PROFILE_PRIVATE)
      .where('mobileNumber', '==', phoneLookup)
      .limit(1)
      .get();
    if (!privSnap.empty) {
      phoneMatchedUid = (privSnap.docs[0].data() as ProfilePrivateDocument).uid;
    } else {
      return { items: [], totalCount: 0 };
    }
  }

  const [usersSnap, profilesSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.USERS).get(),
    adminDb.collection(COLLECTIONS.PROFILES).get(),
  ]);

  const profileMap = new Map<string, PublicProfileDocument>();
  for (const d of profilesSnap.docs) {
    const p = d.data() as PublicProfileDocument;
    profileMap.set(p.uid, p);
  }

  const needle = search?.toLowerCase() ?? '';
  const combined = usersSnap.docs
    .map((d) => d.data() as UserDocument)
    .filter((u) => u.role === 'BRIDE' || u.role === 'GROOM')
    .filter((u) => {
      if (phoneMatchedUid && u.uid !== phoneMatchedUid) return false;
      if (status !== 'ALL' && u.accountStatus !== status) return false;
      const prof = profileMap.get(u.uid);
      if (!needle) return true;
      return (
        u.displayName.toLowerCase().includes(needle) ||
        (prof?.fullName ?? '').toLowerCase().includes(needle) ||
        (prof?.matrimonyId ?? '').toLowerCase().includes(needle)
      );
    })
    .map((u) => {
      const prof = profileMap.get(u.uid);
      return {
        uid: u.uid,
        role: u.role,
        accountStatus: u.accountStatus,
        displayName: prof?.fullName || u.displayName,
        matrimonyId: prof?.matrimonyId ?? null,
        profileStatus: prof?.status ?? 'DRAFT',
        paymentStatus: prof?.paymentStatus ?? 'UNPAID',
        nativeDistrict: prof?.nativeDistrict ?? '—',
      };
    });

  return {
    items: combined.slice(offset, offset + limit),
    totalCount: combined.length,
  };
}

export async function adminUpdateMemberProfileHandler(
  adminUid: string,
  rawInput: unknown
) {
  const parsed = adminUpdateProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid profile edit.');
  }
  const { targetUid, reason, updates } = parsed.data;
  const profileRef = adminDb.collection(COLLECTIONS.PROFILES).doc(targetUid);
  const snap = await profileRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Member profile not found.');
  }
  const prof = snap.data() as PublicProfileDocument;

  await profileRef.update({
    ...updates,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'ADMIN_EDITED_MEMBER_PROFILE',
    targetCollection: COLLECTIONS.PROFILES,
    targetId: targetUid,
    metadata: { matrimonyId: prof.matrimonyId, reason, fields: Object.keys(updates) },
  });

  return { ok: true, targetUid };
}

export async function moderateMemberAccountHandler(
  adminUid: string,
  adminDoc: AdminDocument,
  rawInput: unknown
) {
  return updateAccountStatusHandler(adminUid, adminDoc, rawInput);
}

export async function getComplaintsHandler() {
  const [reportsSnap, profilesSnap] = await Promise.all([
    adminDb.collection(COLLECTIONS.REPORTS).get(),
    adminDb.collection(COLLECTIONS.PROFILES).get(),
  ]);
  const profileMap = new Map<string, PublicProfileDocument>();
  for (const d of profilesSnap.docs) {
    const p = d.data() as PublicProfileDocument;
    profileMap.set(p.uid, p);
  }

  const items = reportsSnap.docs.map((d) => {
    const r = d.data() as Record<string, unknown>;
    const reporter = profileMap.get(String(r.reporterUid ?? ''));
    const reported = profileMap.get(String(r.reportedUid ?? ''));
    return {
      ...r,
      reporterName: reporter?.fullName ?? 'Member',
      reporterMatrimonyId: reporter?.matrimonyId ?? null,
      reportedName: reported?.fullName ?? 'Member',
      reportedAccountStatus: reported?.status ?? 'UNKNOWN',
    };
  });

  return { items };
}

export async function updateComplaintStatusHandler(
  adminUid: string,
  adminDoc: AdminDocument,
  rawInput: unknown
) {
  const parsed = updateComplaintSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid complaint update.');
  }
  const { reportId, status, adminNotes, suspendReportedUser } = parsed.data;
  const reportRef = adminDb.collection(COLLECTIONS.REPORTS).doc(reportId);
  const snap = await reportRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Complaint record not found.');
  }
  const report = snap.data() as Record<string, unknown>;
  const reportedUid = String(report.reportedUid ?? '');

  await reportRef.update({
    status,
    adminNotes,
    resolvedBy: adminUid,
    updatedAt: FieldValue.serverTimestamp(),
  });

  if (suspendReportedUser && reportedUid) {
    await updateAccountStatusHandler(adminUid, adminDoc, {
      targetUid: reportedUid,
      accountStatus: 'SUSPENDED',
      reason: `Suspended via complaint ${reportId}: ${adminNotes}`,
    });
  }

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'COMPLAINT_UPDATED',
    targetCollection: COLLECTIONS.REPORTS,
    targetId: reportId,
    metadata: { status, adminNotes, suspendReportedUser, reportedUid },
  });

  return { ok: true, reportId, status };
}

export async function getAuditLogsHandler() {
  const snap = await adminDb
    .collection(COLLECTIONS.AUDIT_LOGS)
    .orderBy('createdAt', 'desc')
    .limit(50)
    .get();
  return {
    items: snap.docs.map((d) => d.data()),
  };
}

export async function updatePlatformSettingsHandler(adminUid: string, rawInput: unknown) {
  const parsed = updateSettingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid settings.');
  }
  const { registrationFeeInr, minimumPoruthamScore, maintenanceMode } = parsed.data;

  await Promise.all([
    adminDb.collection(COLLECTIONS.APP_SETTINGS).doc('billing').set(
      {
        registrationFeeInr,
        currency: 'INR',
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: adminUid,
      },
      { merge: true }
    ),
    adminDb.collection(COLLECTIONS.APP_SETTINGS).doc('horoscopeRules').set(
      {
        minimumScore: minimumPoruthamScore,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: adminUid,
      },
      { merge: true }
    ),
    adminDb.collection(COLLECTIONS.APP_SETTINGS).doc('platform').set(
      {
        maintenanceMode,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: adminUid,
      },
      { merge: true }
    ),
  ]);

  await writeAuditLog({
    actorUid: adminUid,
    actorRole: 'ADMIN',
    action: 'PLATFORM_SETTINGS_UPDATED',
    targetCollection: COLLECTIONS.APP_SETTINGS,
    targetId: 'platform',
    metadata: { registrationFeeInr, minimumPoruthamScore, maintenanceMode },
  });

  return { ok: true };
}
