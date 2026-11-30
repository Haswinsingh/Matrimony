/**
 * Creates a timestamped, complete logical export of every top-level Firestore
 * collection, including empty collections listed by the application schema.
 */
'use strict';

require('dotenv').config();
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore, Timestamp, FieldPath } = require('firebase-admin/firestore');
const { COLLECTION_ORDER } = require('./migrationUtils');

function initAdmin() {
  if (getApps().length) return;
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) throw new Error('FIREBASE_PROJECT_ID is required.');

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    initializeApp({
      credential: require('firebase-admin').credential.applicationDefault(),
      projectId,
    });
  } else if (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
    initializeApp({
      credential: cert({
        projectId,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
      projectId,
    });
  } else {
    throw new Error('No Firebase Admin credentials found.');
  }
}

function convertTimestamps(value) {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(convertTimestamps);
  if (value && typeof value === 'object') {
    if (typeof value.latitude === 'number' && typeof value.longitude === 'number') {
      return { latitude: value.latitude, longitude: value.longitude };
    }
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, convertTimestamps(item)])
    );
  }
  return value;
}

async function writeJsonArray(db, collectionName, outputDir, batchSize = 500) {
  const file = path.join(outputDir, `${collectionName}.json`);
  if (fs.existsSync(file)) throw new Error(`Refusing to overwrite an existing export: ${file}`);
  const tempFile = `${file}.tmp`;
  const stream = fs.createWriteStream(tempFile, { encoding: 'utf8' });
  let count = 0;
  let cursor = null;

  const write = async (chunk) => {
    if (stream.write(chunk)) return;
    await new Promise((resolve, reject) => {
      stream.once('drain', resolve);
      stream.once('error', reject);
    });
  };

  try {
    await write('[\n');
    while (true) {
      let query = db.collection(collectionName)
        .orderBy(FieldPath.documentId())
        .limit(batchSize);
      if (cursor) query = query.startAfter(cursor);
      const snapshot = await query.get();
      if (snapshot.empty) break;

      for (const document of snapshot.docs) {
        const record = { ...convertTimestamps(document.data()), _firestoreId: document.id };
        await write(`${count ? ',\n' : ''}${JSON.stringify(record)}`);
        count += 1;
      }
      cursor = snapshot.docs[snapshot.docs.length - 1];
      if (snapshot.size < batchSize) break;
    }
    await write('\n]\n');
    await new Promise((resolve, reject) => {
      stream.once('error', reject);
      stream.end(resolve);
    });
    fs.renameSync(tempFile, file);
    const hash = await new Promise((resolve, reject) => {
      const digest = crypto.createHash('sha256');
      const input = fs.createReadStream(file);
      input.on('data', chunk => digest.update(chunk));
      input.once('error', reject);
      input.once('end', () => resolve(digest.digest('hex')));
    });
    return { count, sha256: hash, file: path.basename(file) };
  } catch (err) {
    stream.destroy();
    if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
    throw err;
  }
}

async function main() {
  initAdmin();
  const db = getFirestore();
  const discovered = await db.listCollections();
  const collectionNames = [...new Set([
    ...COLLECTION_ORDER,
    ...discovered.map(collection => collection.id),
  ])].sort((a, b) => {
    const ai = COLLECTION_ORDER.indexOf(a);
    const bi = COLLECTION_ORDER.indexOf(b);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.localeCompare(b);
  });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const baseDir = path.join(__dirname, '..', 'migrations', 'data', 'exports');
  const outputDir = path.resolve(
    process.argv.find(arg => arg.startsWith('--output-dir='))?.split('=').slice(1).join('=') ||
    path.join(baseDir, timestamp)
  );
  fs.mkdirSync(outputDir, { recursive: true });

  const manifest = {
    projectId: process.env.FIREBASE_PROJECT_ID,
    exportedAt: new Date().toISOString(),
    exportType: 'logical-json',
    collections: {},
  };

  for (const collectionName of collectionNames) {
    console.log(`Exporting ${collectionName}…`);
    const result = await writeJsonArray(db, collectionName, outputDir);
    manifest.collections[collectionName] = { ...result, status: 'ok' };
    console.log(`  ${result.count} documents`);
  }

  manifest.totalDocuments = Object.values(manifest.collections)
    .reduce((sum, item) => sum + item.count, 0);
  const manifestPath = path.join(outputDir, 'export-manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`Logical export completed: ${manifest.totalDocuments} documents.`);
  console.log(`Manifest: ${manifestPath}`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Firestore export failed:', err.message);
    process.exitCode = 1;
  });
}

module.exports = { convertTimestamps, writeJsonArray, main };
