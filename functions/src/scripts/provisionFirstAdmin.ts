/**
 * Operator-only CLI script to provision the initial SUPER_ADMIN account.
 * NEVER expose this functionality as a public HTTP or callable endpoint.
 *
 * Usage (requires Firebase Admin SDK credentials via GOOGLE_APPLICATION_CREDENTIALS
 * or Firebase Emulator environment):
 *   npx ts-node src/scripts/provisionFirstAdmin.ts --email admin@example.com --name "Chief Admin"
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

async function run() {
  const email = parseArg('--email');
  const displayName = parseArg('--name') ?? 'Platform Super Admin';

  if (!email) {
    console.error('Usage: provisionFirstAdmin --email <existing-firebase-auth-email> [--name <displayName>]');
    process.exit(1);
  }

  const userRecord = await adminAuth.getUserByEmail(email.trim().toLowerCase());
  const uid = userRecord.uid;

  await adminAuth.setCustomUserClaims(uid, { role: 'ADMIN' });
  await adminAuth.revokeRefreshTokens(uid);

  await adminDb.collection(COLLECTIONS.ADMINS).doc(uid).set(
    {
      uid,
      email: email.trim().toLowerCase(),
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
      email: email.trim().toLowerCase(),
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
    metadata: { email: email.trim().toLowerCase() },
  });

  console.log(`Provisioned SUPER_ADMIN for uid=${uid} (${email}).`);
}

run().catch((err) => {
  console.error('Failed to provision initial SUPER_ADMIN:', err);
  process.exit(1);
});
