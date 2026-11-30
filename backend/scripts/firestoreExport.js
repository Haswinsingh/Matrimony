/**
 * firestoreExport.js
 * Exports every Firestore collection to JSON files in backend/migrations/data/
 *
 * Usage:
 *   cd backend
 *   node scripts/firestoreExport.js
 *
 * Requires:
 *   GOOGLE_APPLICATION_CREDENTIALS or FIREBASE_PROJECT_ID + inline credentials
 *   FIREBASE_PROJECT_ID
 *
 * Output:
 *   backend/migrations/data/<collection>.json
 *   backend/migrations/data/export-manifest.json
 */
'use strict';

require('dotenv').config();
const path = require('path');
const fs   = require('fs');
const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore, Timestamp }       = require('firebase-admin/firestore');

// ── Helpers ──────────────────────────────────────────────────────────────────

function initAdmin() {
  if (getApps().length) return;
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) throw new Error('FIREBASE_PROJECT_ID is required.');

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    initializeApp({ credential: require('firebase-admin').credential.applicationDefault(), projectId });
  } else if (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
    initializeApp({
      credential: cert({
        projectId,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
    });
  } else {
    throw new Error('No Firebase Admin credentials found.');
  }
}

/** Converts all Firestore Timestamp values to ISO strings recursively. */
function convertTimestamps(obj) {
  if (obj === null || obj === undefined) return obj;
  if (obj instanceof Timestamp)         return obj.toDate().toISOString();
  if (Array.isArray(obj))               return obj.map(convertTimestamps);
  if (typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) out[k] = convertTimestamps(v);
    return out;
  }
  return obj;
}

/** Fetches all documents from a collection in pages of `batchSize`. */
async function exportCollection(db, collectionName, outputDir, batchSize = 500) {
  console.log(`  Exporting ${collectionName}…`);
  const docs   = [];
  let   query  = db.collection(collectionName).limit(batchSize);
  let   last   = null;

  while (true) {
    const snap = last ? await query.startAfter(last).get() : await query.get();
    if (snap.empty) break;
    for (const doc of snap.docs) {
      docs.push({ _firestoreId: doc.id, ...convertTimestamps(doc.data()) });
    }
    last = snap.docs[snap.docs.length - 1];
    if (snap.size < batchSize) break;
    console.log(`    … ${docs.length} docs so far`);
  }

  const outPath = path.join(outputDir, `${collectionName}.json`);
  fs.writeFileSync(outPath, JSON.stringify(docs, null, 2), 'utf-8');
  console.log(`  ✅ ${collectionName}: ${docs.length} docs → ${outPath}`);
  return docs.length;
}

// ── Collections to export (ordered by dependency) ────────────────────────────

const COLLECTIONS = [
  'admins', 'appSettings', 'counters',
  'users', 'profiles', 'profilePrivate', 'partnerPreferences',
  'horoscopeDetails', 'horoscopeCompatibility',
  'payments', 'eventPayments', 'eventRegistrations', 'eventCheckIns',
  'contactRequests', 'conversations', 'messages',
  'whatsappConsents', 'privacySettings',
  'favourites', 'recentlyViewed',
  'reports', 'notifications', 'notificationPreferences',
  'supportInquiries', 'auditLogs',
  'processedWebhookEvents', 'rateLimits',
];

// ── Main ─────────────────────────────────────────────────────────────────────

(async () => {
  try {
    initAdmin();
    const db = getFirestore();

    const outputDir = path.join(__dirname, '..', 'migrations', 'data');
    fs.mkdirSync(outputDir, { recursive: true });

    const manifest = { exportedAt: new Date().toISOString(), collections: {} };
    let   total    = 0;

    for (const col of COLLECTIONS) {
      try {
        const count = await exportCollection(db, col, outputDir);
        manifest.collections[col] = { count, status: 'ok' };
        total += count;
      } catch (err) {
        console.warn(`  ⚠️  ${col}: skipped – ${err.message}`);
        manifest.collections[col] = { count: 0, status: 'skipped', error: err.message };
      }
    }

    manifest.totalDocuments = total;
    fs.writeFileSync(
      path.join(outputDir, 'export-manifest.json'),
      JSON.stringify(manifest, null, 2),
      'utf-8'
    );

    console.log(`\n✅ Export complete. ${total} documents across ${COLLECTIONS.length} collections.`);
    console.log(`   Manifest: ${path.join(outputDir, 'export-manifest.json')}`);
  } catch (err) {
    console.error('❌ Export failed:', err.message);
    process.exit(1);
  }
})();
