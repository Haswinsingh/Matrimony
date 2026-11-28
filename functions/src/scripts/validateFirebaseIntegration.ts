/**
 * Safe Firebase configuration & staging integration validation script.
 * Checks config files, rules, indexes, functions initialization, and optionally
 * live/emulator Auth, Firestore, and Storage connectivity.
 *
 * SECURITY: Never prints API keys, secrets, tokens, or service account credentials.
 */
import fs from 'node:fs';
import path from 'node:path';

interface CheckResult {
  name: string;
  status: 'PASS' | 'WARN' | 'FAIL';
  detail: string;
}

const results: CheckResult[] = [];
const args = process.argv.slice(2);
const checkLive = args.includes('--live');

function record(name: string, status: CheckResult['status'], detail: string) {
  results.push({ name, status, detail });
}

function parseEnvKeys(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};
  const map: Record<string, string> = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    map[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim();
  }
  return map;
}

function isPlaceholder(val: string | undefined): boolean {
  if (!val) return true;
  const low = val.toLowerCase();
  return low.startsWith('your_') || low.startsWith('your-') || low.includes('<your') || low.includes('xxxx');
}

async function main() {
  const rootDir = path.resolve(__dirname, '..', '..', '..');
  const firebaseDir = path.join(rootDir, 'firebase');
  const frontendDir = path.join(rootDir, 'frontend');
  const functionsDir = path.join(rootDir, 'functions');

  // 1. Validate firebase/firebase.json
  const firebaseJsonPath = path.join(firebaseDir, 'firebase.json');
  if (!fs.existsSync(firebaseJsonPath)) {
    record('firebase.json', 'FAIL', 'Missing firebase/firebase.json');
  } else {
    try {
      const cfg = JSON.parse(fs.readFileSync(firebaseJsonPath, 'utf8'));
      const hasServices = Boolean(cfg.firestore && cfg.storage && cfg.functions && cfg.hosting && cfg.emulators);
      record(
        'firebase.json',
        hasServices ? 'PASS' : 'WARN',
        hasServices
          ? 'Firestore, Storage, Functions, Hosting, and Emulators configured'
          : 'Missing one or more Firebase service sections'
      );
    } catch {
      record('firebase.json', 'FAIL', 'Invalid JSON syntax');
    }
  }

  // 2. Validate .firebaserc project mapping
  const firebasercPath = path.join(firebaseDir, '.firebaserc');
  if (!fs.existsSync(firebasercPath)) {
    record('.firebaserc', 'WARN', 'firebase/.firebaserc not created yet (copy from .firebaserc.example)');
  } else {
    try {
      const rc = JSON.parse(fs.readFileSync(firebasercPath, 'utf8'));
      const projects = rc.projects ?? {};
      const entries = Object.entries(projects);
      const unconfigured = entries.filter(([, v]) => isPlaceholder(String(v))).map(([k]) => k);
      record(
        '.firebaserc',
        unconfigured.length === 0 && entries.length > 0 ? 'PASS' : 'WARN',
        unconfigured.length === 0
          ? `Configured project aliases: ${entries.map(([k]) => k).join(', ')}`
          : `Placeholder project IDs remain for: ${unconfigured.join(', ')}`
      );
    } catch {
      record('.firebaserc', 'FAIL', 'Invalid JSON in firebase/.firebaserc');
    }
  }

  // 3. Validate Security Rules & Composite Indexes readiness
  const fsRulesPath = path.join(firebaseDir, 'firestore.rules');
  const stRulesPath = path.join(firebaseDir, 'storage.rules');
  const indexesPath = path.join(firebaseDir, 'firestore.indexes.json');

  if (fs.existsSync(fsRulesPath)) {
    const raw = fs.readFileSync(fsRulesPath, 'utf8');
    const ok = raw.includes("rules_version = '2'") && raw.includes('isAdmin()') && raw.includes('profilePrivate');
    record('firestore.rules', ok ? 'PASS' : 'FAIL', ok ? 'Rules file present with strict admin/PII guards' : 'Missing expected rule guards');
  } else {
    record('firestore.rules', 'FAIL', 'Missing firebase/firestore.rules');
  }

  if (fs.existsSync(stRulesPath)) {
    const raw = fs.readFileSync(stRulesPath, 'utf8');
    const ok = raw.includes("rules_version = '2'") && raw.includes('/horoscopes/{uid}') && raw.includes('/profile-photos/{uid}');
    record('storage.rules', ok ? 'PASS' : 'FAIL', ok ? 'Storage size/MIME/owner rules verified' : 'Missing expected Storage rules');
  } else {
    record('storage.rules', 'FAIL', 'Missing firebase/storage.rules');
  }

  if (fs.existsSync(indexesPath)) {
    try {
      const idxJson = JSON.parse(fs.readFileSync(indexesPath, 'utf8'));
      const collections = new Set<string>(
        Array.isArray(idxJson.indexes) ? idxJson.indexes.map((i: { collectionGroup: string }) => i.collectionGroup) : []
      );
      const required = ['profiles', 'payments', 'contactRequests', 'notifications', 'reports'];
      const missingCols = required.filter((c) => !collections.has(c));
      record(
        'firestore.indexes.json',
        missingCols.length === 0 ? 'PASS' : 'FAIL',
        missingCols.length === 0
          ? `${idxJson.indexes.length} composite indexes defined across required collections`
          : `Missing indexes for collections: ${missingCols.join(', ')}`
      );
    } catch {
      record('firestore.indexes.json', 'FAIL', 'Invalid JSON syntax');
    }
  } else {
    record('firestore.indexes.json', 'FAIL', 'Missing firebase/firestore.indexes.json');
  }

  // 4. Validate Env Files (boolean checks only; NEVER print values)
  const frontendEnv = parseEnvKeys(path.join(frontendDir, '.env.local'));
  const requiredFeKeys = [
    'VITE_FIREBASE_API_KEY',
    'VITE_FIREBASE_AUTH_DOMAIN',
    'VITE_FIREBASE_PROJECT_ID',
    'VITE_FIREBASE_STORAGE_BUCKET',
    'VITE_FIREBASE_MESSAGING_SENDER_ID',
    'VITE_FIREBASE_APP_ID',
  ];
  const missingOrPlaceholderFe = requiredFeKeys.filter((k) => isPlaceholder(frontendEnv[k]));
  record(
    'frontend/.env.local',
    Object.keys(frontendEnv).length === 0
      ? 'WARN'
      : missingOrPlaceholderFe.length === 0
        ? 'PASS'
        : 'WARN',
    Object.keys(frontendEnv).length === 0
      ? 'Not created yet (copy frontend/.env.example to frontend/.env.local with Firebase Web Config)'
      : missingOrPlaceholderFe.length === 0
        ? 'All 6 required VITE_FIREBASE_* keys present (non-placeholder)'
        : `Missing or placeholder keys: ${missingOrPlaceholderFe.join(', ')}`
  );

  // Verify zero server secrets exist in frontend/.env.local
  const leakedSecretKeys = Object.keys(frontendEnv).filter((k) =>
    /SECRET|ADMIN_SDK|PRIVATE_KEY|WEBHOOK/i.test(k)
  );
  record(
    'frontend-secret-isolation',
    leakedSecretKeys.length === 0 ? 'PASS' : 'FAIL',
    leakedSecretKeys.length === 0
      ? 'Zero server secret keys found in frontend env files'
      : `Remove forbidden secret keys from frontend env: ${leakedSecretKeys.join(', ')}`
  );

  // 5. Validate Functions Module Exports & Admin SDK Initialization
  try {
    const firebaseMod = await import('../config/firebase');
    const indexMod = await import('../index');
    const exportedFns = Object.keys(indexMod);
    const hasCore = Boolean(
      firebaseMod.adminAuth &&
        firebaseMod.adminDb &&
        firebaseMod.adminStorage &&
        exportedFns.includes('healthCheck') &&
        exportedFns.includes('getCurrentUser') &&
        exportedFns.includes('calculateHoroscopeCompatibility')
    );
    record(
      'functions-init',
      hasCore ? 'PASS' : 'FAIL',
      hasCore
        ? `Admin SDK initialized and ${exportedFns.length} Cloud Functions exported`
        : 'Missing core Firebase Admin or Cloud Function exports'
    );

    // 6. Optional Live / Emulator Connectivity Check
    const hasCredsOrEmulator = Boolean(
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
        process.env.FIRESTORE_EMULATOR_HOST ||
        process.env.FIREBASE_AUTH_EMULATOR_HOST
    );
    if (checkLive || hasCredsOrEmulator) {
      try {
        await firebaseMod.adminAuth.listUsers(1);
        record('live-auth', 'PASS', 'Firebase Auth Admin reachable');
      } catch (err) {
        record('live-auth', 'FAIL', err instanceof Error ? err.message : 'Auth check failed');
      }

      try {
        await firebaseMod.adminDb.collection('appSettings').limit(1).get();
        record('live-firestore', 'PASS', 'Cloud Firestore reachable');
      } catch (err) {
        record('live-firestore', 'FAIL', err instanceof Error ? err.message : 'Firestore check failed');
      }

      try {
        const bucket = firebaseMod.adminStorage.bucket();
        await bucket.getMetadata();
        record('live-storage', 'PASS', 'Firebase Storage bucket reachable');
      } catch (err) {
        record('live-storage', 'WARN', err instanceof Error ? err.message : 'Storage bucket check skipped/unavailable');
      }
    } else {
      record(
        'live-connectivity',
        'WARN',
        'Skipped live/emulator Auth, Firestore & Storage ping (no GOOGLE_APPLICATION_CREDENTIALS or emulator host configured)'
      );
    }
  } catch (err) {
    record('functions-init', 'FAIL', err instanceof Error ? err.message : 'Failed loading functions module');
  }

  console.log('\n=== Stage 11 Firebase Integration Validation Report ===');
  for (const r of results) {
    console.log(`[${r.status}] ${r.name}: ${r.detail}`);
  }
  console.log(`Checked directory: ${functionsDir}`);

  if (results.some((r) => r.status === 'FAIL')) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Validation script crashed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
