import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { adminAuth, adminDb, FieldValue } from '../config/firebase';
import { COLLECTIONS } from '../config/constants';
import { writeAuditLog } from '../utils/audit';
import { createServerNotification } from '../notifications/notificationService';
import type { AdminDocument, AdminLevel, SupportedLanguage, UserDocument, UserRole } from '../types/domain';

export const initializeMemberSchema = z.object({
  role: z.enum(['BRIDE', 'GROOM']),
  displayName: z.string().trim().min(2).max(100),
  preferredLanguage: z.enum(['en', 'ta']).default('en'),
  phoneNumber: z
    .string()
    .trim()
    .regex(/^\+91[6-9]\d{9}$/, 'Phone number must be normalized to +91XXXXXXXXXX')
    .optional(),
});

export const provisionAdminSchema = z.object({
  targetUid: z.string().trim().min(6),
  email: z.string().trim().email(),
  displayName: z.string().trim().min(2).max(100),
  adminLevel: z.enum(['SUPER_ADMIN', 'MODERATOR']).default('MODERATOR'),
});

export const revokeAdminSchema = z.object({
  targetUid: z.string().trim().min(6),
  reason: z.string().trim().min(5).max(300),
});

export const updateAccountStatusSchema = z.object({
  targetUid: z.string().trim().min(6),
  accountStatus: z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED']),
  reason: z.string().trim().min(5).max(300),
});

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]\d{9}$/.test(digits.slice(2))) {
    return `+${digits}`;
  }
  throw new HttpsError('invalid-argument', 'Invalid Indian mobile number. Expected 10 digits or +91 format.');
}

export async function initializeMemberAccountHandler(
  uid: string,
  rawInput: unknown
): Promise<{ uid: string; role: 'BRIDE' | 'GROOM'; accountStatus: 'ACTIVE' }> {
  const parsed = initializeMemberSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    if (firstIssue?.path.includes('role')) {
      throw new HttpsError(
        'permission-denied',
        'Role must be BRIDE or GROOM. Administrator privileges cannot be self-assigned.'
      );
    }
    throw new HttpsError('invalid-argument', firstIssue?.message ?? 'Invalid registration payload.');
  }

  const input = parsed.data;
  const authUser = await adminAuth.getUser(uid);
  const existingClaimRole = authUser.customClaims?.role as UserRole | undefined;
  if (existingClaimRole === 'ADMIN') {
    throw new HttpsError('failed-precondition', 'Administrator accounts cannot register as members.');
  }

  const userRef = adminDb.collection(COLLECTIONS.USERS).doc(uid);
  const adminRef = adminDb.collection(COLLECTIONS.ADMINS).doc(uid);

  await adminDb.runTransaction(async (tx) => {
    const [userSnap, adminSnap] = await Promise.all([tx.get(userRef), tx.get(adminRef)]);

    if (adminSnap.exists) {
      throw new HttpsError('failed-precondition', 'Administrator accounts cannot initialize member roles.');
    }

    if (userSnap.exists) {
      const existing = userSnap.data() as UserDocument;
      if (existing.role !== input.role) {
        throw new HttpsError(
          'failed-precondition',
          `Conflicting role assignment: account is already initialized as ${existing.role}.`
        );
      }
      throw new HttpsError('already-exists', 'Member account is already initialized.');
    }

    const newUser: Omit<UserDocument, 'createdAt' | 'updatedAt' | 'lastLoginAt'> & {
      createdAt: FirebaseFirestore.FieldValue;
      updatedAt: FirebaseFirestore.FieldValue;
      lastLoginAt: FirebaseFirestore.FieldValue;
    } = {
      uid,
      role: input.role,
      email: authUser.email ?? null,
      phoneNumber: authUser.phoneNumber ?? input.phoneNumber ?? null,
      phoneVerified: Boolean(authUser.phoneNumber),
      emailVerified: Boolean(authUser.emailVerified),
      displayName: input.displayName,
      preferredLanguage: input.preferredLanguage as SupportedLanguage,
      fcmTokens: [],
      blockedUids: [],
      accountStatus: 'ACTIVE',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      lastLoginAt: FieldValue.serverTimestamp(),
    };

    tx.set(userRef, newUser);
  });

  await adminAuth.setCustomUserClaims(uid, { role: input.role });

  await writeAuditLog({
    actorUid: uid,
    actorRole: input.role,
    action: 'MEMBER_ACCOUNT_INITIALIZED',
    targetCollection: COLLECTIONS.USERS,
    targetId: uid,
    metadata: { role: input.role },
  });

  return { uid, role: input.role, accountStatus: 'ACTIVE' };
}

export async function getCurrentUserHandler(uid: string, tokenRole: unknown) {
  const [authUser, userSnap, adminSnap] = await Promise.all([
    adminAuth.getUser(uid),
    adminDb.collection(COLLECTIONS.USERS).doc(uid).get(),
    adminDb.collection(COLLECTIONS.ADMINS).doc(uid).get(),
  ]);

  // Sync emailVerified / phoneVerified safely if user doc exists
  if (!userSnap.exists && !adminSnap.exists) {
    return {
      initialized: false,
      uid,
      role: null,
      accountStatus: null,
      emailVerified: authUser.emailVerified,
      phoneVerified: Boolean(authUser.phoneNumber),
      adminActive: false,
      adminLevel: null,
      user: null,
    };
  }

  const userData = userSnap.exists ? (userSnap.data() as UserDocument) : null;
  const adminData = adminSnap.exists ? (adminSnap.data() as AdminDocument) : null;

  if (userData && userData.accountStatus !== 'ACTIVE') {
    throw new HttpsError(
      'permission-denied',
      `Your account is currently ${userData.accountStatus.toLowerCase()}. Please contact support.`
    );
  }

  const isClaimAdmin = tokenRole === 'ADMIN' || authUser.customClaims?.role === 'ADMIN';
  if (isClaimAdmin || adminData) {
    if (!isClaimAdmin || !adminData || adminData.active !== true) {
      throw new HttpsError(
        'permission-denied',
        'Administrator access is disabled or incomplete.'
      );
    }
    return {
      initialized: true,
      uid,
      role: 'ADMIN' as const,
      accountStatus: userData?.accountStatus ?? 'ACTIVE',
      emailVerified: authUser.emailVerified,
      phoneVerified: Boolean(authUser.phoneNumber),
      adminActive: true,
      adminLevel: adminData.adminLevel,
      user: userData,
    };
  }

  if (userSnap.exists && userData) {
    await userSnap.ref.update({
      emailVerified: authUser.emailVerified,
      phoneVerified: Boolean(authUser.phoneNumber),
      lastLoginAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  return {
    initialized: true,
    uid,
    role: userData?.role ?? null,
    accountStatus: userData?.accountStatus ?? 'ACTIVE',
    emailVerified: authUser.emailVerified,
    phoneVerified: Boolean(authUser.phoneNumber),
    adminActive: false,
    adminLevel: null,
    user: userData,
  };
}

export async function provisionAdminHandler(
  callerUid: string,
  callerAdmin: AdminDocument,
  rawInput: unknown
) {
  if (callerAdmin.adminLevel !== 'SUPER_ADMIN') {
    throw new HttpsError('permission-denied', 'Only a SUPER_ADMIN can provision administrators.');
  }

  const parsed = provisionAdminSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid admin input.');
  }

  const { targetUid, email, displayName, adminLevel } = parsed.data;
  const targetAuthUser = await adminAuth.getUser(targetUid);
  if (targetAuthUser.email && targetAuthUser.email.toLowerCase() !== email.toLowerCase()) {
    throw new HttpsError('invalid-argument', 'Target UID email does not match Firebase Auth email.');
  }

  const adminRef = adminDb.collection(COLLECTIONS.ADMINS).doc(targetUid);
  const userRef = adminDb.collection(COLLECTIONS.USERS).doc(targetUid);

  await adminDb.runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);

    tx.set(
      adminRef,
      {
        uid: targetUid,
        email: email.toLowerCase(),
        displayName,
        adminLevel: adminLevel as AdminLevel,
        active: true,
        createdBy: callerUid,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    if (userSnap.exists) {
      tx.update(userRef, {
        role: 'ADMIN',
        accountStatus: 'ACTIVE',
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else {
      tx.set(userRef, {
        uid: targetUid,
        role: 'ADMIN',
        email: email.toLowerCase(),
        phoneNumber: targetAuthUser.phoneNumber ?? null,
        phoneVerified: Boolean(targetAuthUser.phoneNumber),
        emailVerified: Boolean(targetAuthUser.emailVerified),
        displayName,
        preferredLanguage: 'en',
        fcmTokens: [],
        blockedUids: [],
        accountStatus: 'ACTIVE',
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        lastLoginAt: FieldValue.serverTimestamp(),
      });
    }
  });

  await adminAuth.setCustomUserClaims(targetUid, { role: 'ADMIN' });
  await adminAuth.revokeRefreshTokens(targetUid);

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: 'ADMIN',
    action: 'ADMIN_PROVISIONED',
    targetCollection: COLLECTIONS.ADMINS,
    targetId: targetUid,
    metadata: { adminLevel, email: email.toLowerCase() },
  });

  return { ok: true, targetUid, adminLevel };
}

export async function revokeAdminAccessHandler(
  callerUid: string,
  callerAdmin: AdminDocument,
  rawInput: unknown
) {
  if (callerAdmin.adminLevel !== 'SUPER_ADMIN') {
    throw new HttpsError('permission-denied', 'Only a SUPER_ADMIN can revoke administrator access.');
  }

  const parsed = revokeAdminSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const { targetUid, reason } = parsed.data;
  if (targetUid === callerUid) {
    throw new HttpsError('failed-precondition', 'A SUPER_ADMIN cannot revoke their own access.');
  }

  const adminRef = adminDb.collection(COLLECTIONS.ADMINS).doc(targetUid);
  const snap = await adminRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Administrator record not found.');
  }

  await adminRef.update({
    active: false,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await adminAuth.setCustomUserClaims(targetUid, {});
  await adminAuth.revokeRefreshTokens(targetUid);

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: 'ADMIN',
    action: 'ADMIN_ACCESS_REVOKED',
    targetCollection: COLLECTIONS.ADMINS,
    targetId: targetUid,
    metadata: { reason },
  });

  return { ok: true, targetUid, active: false };
}

export async function updateAccountStatusHandler(
  callerUid: string,
  callerAdmin: AdminDocument,
  rawInput: unknown
) {
  const parsed = updateAccountStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const { targetUid, accountStatus, reason } = parsed.data;
  if (targetUid === callerUid) {
    throw new HttpsError('failed-precondition', 'Cannot change your own account status.');
  }

  const targetAdminSnap = await adminDb.collection(COLLECTIONS.ADMINS).doc(targetUid).get();
  if (targetAdminSnap.exists) {
    const targetAdmin = targetAdminSnap.data() as AdminDocument;
    if (targetAdmin.adminLevel === 'SUPER_ADMIN' && callerAdmin.adminLevel !== 'SUPER_ADMIN') {
      throw new HttpsError('permission-denied', 'Only a SUPER_ADMIN can modify another SUPER_ADMIN.');
    }
  }

  const userRef = adminDb.collection(COLLECTIONS.USERS).doc(targetUid);
  const profileRef = adminDb.collection(COLLECTIONS.PROFILES).doc(targetUid);

  await adminDb.runTransaction(async (tx) => {
    const [userSnap, profileSnap] = await Promise.all([tx.get(userRef), tx.get(profileRef)]);
    if (!userSnap.exists) {
      throw new HttpsError('not-found', 'Target user account does not exist.');
    }

    tx.update(userRef, {
      accountStatus,
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (targetAdminSnap.exists && accountStatus !== 'ACTIVE') {
      tx.update(targetAdminSnap.ref, {
        active: false,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    if (profileSnap.exists && accountStatus !== 'ACTIVE') {
      tx.update(profileRef, {
        status: accountStatus,
        isDiscoverable: false,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  });

  await adminAuth.updateUser(targetUid, { disabled: accountStatus !== 'ACTIVE' });
  if (accountStatus !== 'ACTIVE') {
    await adminAuth.revokeRefreshTokens(targetUid);
    const contactReqCol = adminDb.collection(COLLECTIONS.CONTACT_REQUESTS);
    if (typeof (contactReqCol as { where?: unknown }).where === 'function') {
      const [fromSnap, toSnap] = await Promise.all([
        contactReqCol
          .where('senderUid', '==', targetUid)
          .where('status', 'in', ['PENDING', 'ACCEPTED'])
          .get(),
        contactReqCol
          .where('receiverUid', '==', targetUid)
          .where('status', 'in', ['PENDING', 'ACCEPTED'])
          .get(),
      ]);
      await Promise.all(
        [...fromSnap.docs, ...toSnap.docs].map((doc) =>
          doc.ref.update({
            status: 'CANCELLED',
            revokedReason: accountStatus === 'SUSPENDED' ? 'SUSPENDED' : 'DEACTIVATED',
            updatedAt: FieldValue.serverTimestamp(),
          })
        )
      );
    }
  }

  if (accountStatus === 'SUSPENDED' || accountStatus === 'ACTIVE') {
    await createServerNotification({
      uid: targetUid,
      type: accountStatus === 'SUSPENDED' ? 'PROFILE_SUSPENDED' : 'PROFILE_REACTIVATED',
      titleEn: accountStatus === 'SUSPENDED' ? 'Account Suspended' : 'Account Reactivated',
      titleTa: accountStatus === 'SUSPENDED' ? 'கணக்கு இடைநிறுத்தப்பட்டது' : 'கணக்கு மீண்டும் செயல்படுத்தப்பட்டது',
      bodyEn:
        accountStatus === 'SUSPENDED'
          ? 'Your account has been suspended by administration. Contact details and visibility have been revoked.'
          : 'Your account has been reactivated. Please review your profile visibility settings.',
      bodyTa:
        accountStatus === 'SUSPENDED'
          ? 'உங்கள் கணக்கு நிர்வாகத்தால் இடைநிறுத்தப்பட்டுள்ளது. தொடர்பு அணுகல் ரத்து செய்யப்பட்டது.'
          : 'உங்கள் கணக்கு மீண்டும் செயல்படுத்தப்பட்டது. உங்கள் சுயவிவர அமைப்புகளைச் சரிபார்க்கவும்.',
      link: '/member/settings',
    });
  }

  await writeAuditLog({
    actorUid: callerUid,
    actorRole: 'ADMIN',
    action: 'ACCOUNT_STATUS_UPDATED',
    targetCollection: COLLECTIONS.USERS,
    targetId: targetUid,
    metadata: { accountStatus, reason },
  });

  return { ok: true, targetUid, accountStatus };
}
