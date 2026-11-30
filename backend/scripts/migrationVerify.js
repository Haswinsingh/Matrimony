/**
 * Verifies exported Firestore records against MongoDB by preserved source ID
 * and business identity. Emits record-level counts and payment/profile checks.
 */
'use strict';

require('dotenv').config();
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const mongoose = require('mongoose');
const { connectToDatabase } = require('../config/database');
const { COLLECTION_ORDER, UPSERT_KEYS, loadModels, transformDocument } = require('./migrationUtils');
const { resolveExportDir } = require('./mongoImport');

const PAYMENT_FIELDS = [
  'razorpayOrderId', 'razorpayPaymentId', 'paymentId', 'amountPaise',
  'currency', 'status', 'paymentStatus',
];

function equalValue(left, right) {
  if (left instanceof Date) left = left.toISOString();
  if (right instanceof Date) right = right.toISOString();
  return String(left ?? '') === String(right ?? '');
}

async function verifyCollection(collection, Model, exportDir) {
  const docs = JSON.parse(fs.readFileSync(path.join(exportDir, `${collection}.json`), 'utf8'));
  const raw = Model.collection;
  const key = UPSERT_KEYS[collection];
  const result = {
    exportedCount: docs.length,
    mongoCollectionCount: await raw.countDocuments(),
    foundByFirestoreId: 0,
    foundByBusinessIdentity: 0,
    missing: [],
    identityMismatches: [],
  };
  const uniqueIds = new Set();
  for (const source of docs) {
    if (!source?._firestoreId || uniqueIds.has(source._firestoreId)) {
      result.identityMismatches.push({
        firestoreId: source?._firestoreId || null,
        reason: 'Missing or duplicate Firestore ID in export.',
      });
      continue;
    }
    uniqueIds.add(source._firestoreId);
    const transformed = transformDocument(collection, source);
    let target = await raw.findOne({ legacyFirestoreId: source._firestoreId });
    if (target) {
      result.foundByFirestoreId += 1;
    } else {
      target = await raw.findOne({ [key]: transformed[key] });
      if (target) result.foundByBusinessIdentity += 1;
    }
    if (!target) {
      result.missing.push(source._firestoreId);
      continue;
    }

    const checks = collection === 'profiles'
      ? ['uid', 'matrimonyId']
      : collection === 'payments' || collection === 'eventPayments'
        ? PAYMENT_FIELDS
        : collection === 'users'
          ? ['uid']
          : [key];
    for (const field of checks) {
      if (transformed[field] !== undefined && !equalValue(target[field], transformed[field])) {
        result.identityMismatches.push({
          firestoreId: source._firestoreId,
          field,
          expected: transformed[field] instanceof Date ? transformed[field].toISOString() : transformed[field],
          actual: target[field] instanceof Date ? target[field].toISOString() : target[field],
        });
      }
    }
  }
  result.status = result.missing.length || result.identityMismatches.length ? 'FAIL' : 'PASS';
  return result;
}

function validateCollectionExport(exportDir, collection, manifest) {
  const entry = manifest.collections[collection];
  if (!entry) throw new Error(`Collection ${collection} missing from export manifest.`);
  const file = entry.file || `${collection}.json`;
  if (path.basename(file) !== file) throw new Error(`Invalid export filename for ${collection}.`);
  const filePath = path.join(exportDir, file);
  const bytes = fs.readFileSync(filePath);
  if (entry.sha256 && crypto.createHash('sha256').update(bytes).digest('hex') !== entry.sha256) {
    throw new Error(`Checksum mismatch for ${file}.`);
  }
  const docs = JSON.parse(bytes.toString('utf8'));
  if (!Array.isArray(docs) || (entry.count !== undefined && docs.length !== entry.count)) {
    throw new Error(`Export count mismatch for ${collection}.`);
  }
}

async function main(args = process.argv.slice(2)) {
  const exportArg = args.find(arg => arg === '--export-dir') ?
    args[args.indexOf('--export-dir') + 1] :
    args.find(arg => arg.startsWith('--export-dir='))?.slice(13);
  const exportDir = resolveExportDir(exportArg);
  const manifestPath = path.join(exportDir, 'export-manifest.json');
  if (!fs.existsSync(manifestPath)) throw new Error(`Missing export manifest: ${manifestPath}`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const models = loadModels();
  const collections = COLLECTION_ORDER.filter(name => manifest.collections[name]);

  await connectToDatabase();
  try {
    const report = {
      runAt: new Date().toISOString(),
      exportDir,
      firestoreProjectId: manifest.projectId || null,
      status: 'PASS',
      collections: {},
      matrimonyIds: { checked: 0, mismatches: [] },
      payments: { checked: 0, mismatches: [] },
      unmappedCollections: Object.keys(manifest.collections).filter(name => !models[name]),
    };
    if (report.unmappedCollections.length) report.status = 'FAIL';

    for (const collection of collections) {
      validateCollectionExport(exportDir, collection, manifest);
      const result = await verifyCollection(collection, models[collection], exportDir);
      report.collections[collection] = result;
      console.log(
        `${result.status} ${collection}: exported=${result.exportedCount}, ` +
        `matched=${result.foundByFirestoreId + result.foundByBusinessIdentity}, ` +
        `missing=${result.missing.length}, mismatches=${result.identityMismatches.length}`
      );
      if (result.status !== 'PASS') report.status = 'FAIL';
    }

    const Profile = models.profiles.collection;
    const profileDocs = JSON.parse(fs.readFileSync(path.join(exportDir, 'profiles.json'), 'utf8'));
    for (const source of profileDocs) {
      if (!source.matrimonyId) continue;
      report.matrimonyIds.checked += 1;
      const mongoProfile = await Profile.findOne({
        $or: [
          { legacyFirestoreId: source._firestoreId },
          { uid: source.uid || source._firestoreId },
        ],
      });
      if (!mongoProfile || mongoProfile.matrimonyId !== source.matrimonyId) {
        report.matrimonyIds.mismatches.push({
          firestoreId: source._firestoreId,
          expected: source.matrimonyId,
          actual: mongoProfile?.matrimonyId || null,
        });
      }
    }

    for (const collection of ['payments', 'eventPayments']) {
      const paymentFile = path.join(exportDir, `${collection}.json`);
      if (!fs.existsSync(paymentFile)) continue;
      const Model = models[collection].collection;
      const paymentDocs = JSON.parse(fs.readFileSync(paymentFile, 'utf8'));
      for (const source of paymentDocs) {
        report.payments.checked += 1;
        const transformed = transformDocument(collection, source);
        const target = await Model.findOne({
          $or: [
            { legacyFirestoreId: source._firestoreId },
            { razorpayOrderId: transformed.razorpayOrderId },
          ],
        });
        const mismatched = PAYMENT_FIELDS.filter(field =>
          transformed[field] !== undefined && !equalValue(target?.[field], transformed[field])
        );
        if (!target || mismatched.length) {
          report.payments.mismatches.push({
            collection,
            firestoreId: source._firestoreId,
            razorpayOrderId: transformed.razorpayOrderId,
            fields: target ? mismatched : ['missing'],
          });
        }
      }
    }

    if (report.matrimonyIds.mismatches.length || report.payments.mismatches.length) {
      report.status = 'FAIL';
    }
    const reportPath = path.join(exportDir, 'verification-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');
    console.log(`Verification ${report.status}. Report: ${reportPath}`);
    if (report.status !== 'PASS') process.exitCode = 1;
    return report;
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Migration verification failed:', err.message);
    process.exitCode = 1;
  });
}

module.exports = { equalValue, verifyCollection, validateCollectionExport, main };
