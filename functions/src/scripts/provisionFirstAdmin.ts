/**
 * Operator-only CLI script to provision or verify the initial SUPER_ADMIN account.
 * NEVER expose this functionality as a public HTTP or callable endpoint.
 *
 * Usage (requires Firebase Admin SDK credentials via GOOGLE_APPLICATION_CREDENTIALS
 * or Firebase Emulator environment):
 *   npm run provision:admin -- --email admin@example.com --name "Chief Admin"
 *   npm run provision:admin -- --email admin@example.com --verify-only
 */
import { adminAuth, adminDb, FieldValue } from '../config/firebase';
import { COLLECTIONS } from '../config/constants';
import { writeAuditLog } from '../utils/audit';

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return undefined;
}

function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

async function run() {
  const email = parseArg('--email');
  const displayName = parseArg('--name') ?? 'Platform Super Admin';
  const verifyOnly = hasFlag('--verify-only');

  if (!email) {
    console.error(
      'Usage: provisionFirstAdmin --email <existing-firebase-auth-email> [--name <displayName>] [--verify-only]'
    );
    process.exit(1);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const usingEmulators = Boolean(
    process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST
  );
  if (!usingEmulators && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    console.warn(
      '[Warning] Neither GOOGLE_APPLICATION_CREDENTIALS nor emulator host env vars are set. Ensure Application Default Credentials target the intended Firebase project.'
    );
  }

  const userRecord = await adminAuth.getUserByEmail(normalizedEmail);
  const uid = userRecord.uid;

  if (verifyOnly) {
    const adminSnap = await adminDb.collection(COLLECTIONS.ADMINS).doc(uid).get();
    const claimsRole = userRecord.customClaims?.role;
    const isAdminRecordActive = Boolean(adminSnap.exists && adminSnap.data()?.active === true);
    const adminLevel = adminSnap.data()?.adminLevel ?? null;

    console.log(
      JSON.stringify(
        {
          uid,
          email: normalizedEmail,
          hasAdminCustomClaim: claimsRole === 'ADMIN',
          hasActiveAdminDoc: isAdminRecordActive,
          adminLevel,
          target: usingEmulators ? 'EMULATOR' : 'CLOUD_PROJECT',
        },
        null,
        2
      )
    );
    if (claimsRole !== 'ADMIN' || !isAdminRecordActive) {
      process.exit(2);
    }
    return;
  }

  await adminAuth.setCustomUserClaims(uid, { role: 'ADMIN' });
  await adminAuth.revokeRefreshTokens(uid);

  await adminDb.collection(COLLECTIONS.ADMINS).doc(uid).set(
    {
      uid,
      email: normalizedEmail,
      displayName,
      adminLevel: 'SUPER_ADMIN',
      active: true,
      createdBy: 'OPERATOR_CLI',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await adminDb.collection(COLLECTIONS.USERS).doc(uid).set(
    {
      uid,
      role: 'ADMIN',
      email: normalizedEmail,
      phoneNumber: userRecord.phoneNumber ?? null,
      phoneVerified: Boolean(userRecord.phoneNumber),
      emailVerified: Boolean(userRecord.emailVerified),
      displayName,
      preferredLanguage: 'en',
      fcmTokens: [],
      blockedUids: [],
      accountStatus: 'ACTIVE',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      lastLoginAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await writeAuditLog({
    actorUid: 'OPERATOR_CLI',
    actorRole: 'SYSTEM',
    action: 'INITIAL_SUPER_ADMIN_PROVISIONED',
    targetCollection: COLLECTIONS.ADMINS,
    targetId: uid,
    metadata: { email: normalizedEmail, target: usingEmulators ? 'EMULATOR' : 'CLOUD_PROJECT' },
  });

  // Post-write verification of both Custom Claim and admins/{uid} record
  const [verifiedAuth, verifiedAdminSnap] = await Promise.all([
    adminAuth.getUser(uid),
    adminDb.collection(COLLECTIONS.ADMINS).doc(uid).get(),
  ]);

  const claimsOk = verifiedAuth.customClaims?.role === 'ADMIN';
  const docOk = Boolean(verifiedAdminSnap.exists && verifiedAdminSnap.data()?.active === true);
  if (!claimsOk || !docOk) {
    throw new Error(`Post-provision verification failed (claimsOk=${claimsOk}, docOk=${docOk}).`);
  }

  console.log(
    `Provisioned and verified SUPER_ADMIN for uid=${uid} (target=${usingEmulators ? 'EMULATOR' : 'CLOUD_PROJECT'}).`
  );
}

run().catch((err) => {
  console.error('Failed to provision initial SUPER_ADMIN:', err instanceof Error ? err.message : err);
  process.exit(1);
});
