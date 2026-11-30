/**
 * Imports a complete logical Firestore export without overwriting existing
 * MongoDB records. Each inserted record retains its source document ID as
 * legacyFirestoreId. Firestore is never modified.
 */
'use strict';

require('dotenv').config();
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const { connectToDatabase } = require('../config/database');
const { seedCounterIfNeeded, COUNTER_IDS } = require('../utils/matrimonyId');
const { COLLECTION_ORDER, UPSERT_KEYS, loadModels, transformDocument } = require('./migrationUtils');
const crypto = require('crypto');

function parseArgs(args) {
  const options = { dryRun: args.includes('--dry-run'), collection: null, exportDir: null };
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--collection') options.collection = args[++i];
    else if (args[i].startsWith('--collection=')) options.collection = args[i].slice(13);
    else if (args[i] === '--export-dir') options.exportDir = args[++i];
    else if (args[i].startsWith('--export-dir=')) options.exportDir = args[i].slice(13);
  }
  return options;
}

function resolveExportDir(explicitDir) {
  if (explicitDir) return path.resolve(explicitDir);
  const exportsDir = path.join(__dirname, '..', 'migrations', 'data', 'exports');
  if (fs.existsSync(exportsDir)) {
    const candidates = fs.readdirSync(exportsDir, { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => path.join(exportsDir, entry.name))
      .filter(dir => fs.existsSync(path.join(dir, 'export-manifest.json')))
      .sort();
    if (candidates.length) return candidates[candidates.length - 1];
  }
  return path.join(__dirname, '..', 'migrations', 'data');
}

function validateExport(exportDir) {
  const manifestPath = path.join(exportDir, 'export-manifest.json');
  if (!fs.existsSync(manifestPath)) throw new Error(`Missing export manifest: ${manifestPath}`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (!manifest.collections || !Object.keys(manifest.collections).length) {
    throw new Error('Export manifest has no collection inventory.');
  }
  return manifest;
}

function validateExportFile(exportDir, collection, manifest) {
  const entry = manifest.collections[collection];
  if (!entry || !entry.file || !entry.sha256) return;
  if (path.basename(entry.file) !== entry.file) throw new Error(`Invalid export filename for ${collection}.`);
  const file = path.join(exportDir, entry.file);
  const digest = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if (digest !== entry.sha256) throw new Error(`Checksum mismatch for export file ${entry.file}.`);
}

function sourceDocuments(exportDir, collection) {
  const file = path.join(exportDir, `${collection}.json`);
  if (!fs.existsSync(file)) throw new Error(`Missing exported collection file: ${file}`);
  const docs = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(docs)) throw new Error(`${file} must contain a JSON array.`);
  return docs;
}

async function importCollection({ collection, Model, exportDir, dryRun, report, rawCollectionOverride, manifest }) {
  if (!report.collections) report.collections = {};
  if (manifest) validateExportFile(exportDir, collection, manifest);
  const docs = sourceDocuments(exportDir, collection);
  if (manifest?.collections?.[collection]?.count !== undefined &&
      manifest.collections[collection].count !== docs.length) {
    throw new Error(`Export count mismatch for ${collection}.`);
  }
  const key = UPSERT_KEYS[collection];
  const ids = new Set();
  const identities = new Set();
  const entry = {
    collection,
    exported: docs.length,
    inserted: 0,
    alreadyImported: 0,
    existingRecords: 0,
    duplicateExportIds: 0,
    errors: [],
    status: 'ok',
  };

  if (!key) throw new Error(`No idempotency key configured for ${collection}.`);
  const rawCollection = rawCollectionOverride || Model.collection;
  if (!dryRun) {
    await rawCollection.createIndex({ legacyFirestoreId: 1 }, { unique: true, sparse: true });
  }

  for (const raw of docs) {
    const sourceId = raw && raw._firestoreId;
    try {
      const doc = transformDocument(collection, raw);
      if (ids.has(sourceId)) {
        entry.duplicateExportIds += 1;
        entry.errors.push({ firestoreId: sourceId, error: 'Duplicate Firestore document ID in export.' });
        continue;
      }
      ids.add(sourceId);
      if (doc[key] === undefined || doc[key] === null || doc[key] === '') {
        throw new Error(`Missing idempotency field "${key}".`);
      }
      const identity = `${key}:${String(doc[key])}`;
      if (identities.has(identity)) {
        entry.errors.push({ firestoreId: sourceId, error: `Duplicate exported identity ${identity}.` });
        continue;
      }
      identities.add(identity);

      const validationError = new Model(doc).validateSync();
      if (validationError) throw validationError;
      if (dryRun) continue;

      const imported = await rawCollection.findOne({ legacyFirestoreId: sourceId }, { projection: { _id: 1 } });
      if (imported) {
        entry.alreadyImported += 1;
        continue;
      }
      const existing = await rawCollection.findOne({ [key]: doc[key] }, { projection: { _id: 1, legacyFirestoreId: 1 } });
      if (existing) {
        if (existing.legacyFirestoreId === sourceId) entry.alreadyImported += 1;
        else entry.existingRecords += 1;
        continue;
      }

      await rawCollection.insertOne(doc);
      entry.inserted += 1;
    } catch (err) {
      if (!dryRun && err.code === 11000) {
        const sameSource = await rawCollection.findOne({ legacyFirestoreId: sourceId }, { projection: { _id: 1 } });
        if (sameSource) {
          entry.alreadyImported += 1;
          continue;
        }
      }
      entry.errors.push({ firestoreId: sourceId || null, error: err.message });
    }
  }

  if (entry.errors.length) entry.status = 'failed';
  report.collections[collection] = entry;
  console.log(
    `${entry.status === 'ok' ? 'OK' : 'FAIL'} ${collection}: ` +
    `${entry.inserted} inserted, ${entry.alreadyImported} previously imported, ` +
    `${entry.existingRecords} pre-existing conflicts, ${entry.errors.length} errors`
  );
}

async function main(args = process.argv.slice(2)) {
  const options = parseArgs(args);
  const exportDir = resolveExportDir(options.exportDir);
  const manifest = validateExport(exportDir);
  const models = loadModels();
  const collections = options.collection ? [options.collection] : COLLECTION_ORDER;
  const report = {
    runAt: new Date().toISOString(),
    exportDir,
    firestoreProjectId: manifest.projectId || null,
    dryRun: options.dryRun,
    status: 'ok',
    collections: {},
  };

  if (!options.dryRun) await connectToDatabase();
  try {
    for (const collection of collections) {
      if (!models[collection]) throw new Error(`No Mongoose model registered for ${collection}.`);
      if (!manifest.collections[collection]) {
        report.collections[collection] = {
          collection,
          status: 'failed',
          errors: [{ error: 'Collection absent from export manifest.' }],
        };
        continue;
      }
      await importCollection({
        collection,
        Model: models[collection],
        exportDir,
        dryRun: options.dryRun,
        report,
        manifest,
      });
    }

    if (!options.dryRun) {
      const Profile = models.profiles;
      const profiles = await Profile.find(
        { matrimonyId: { $type: 'string' } },
        { matrimonyId: 1 }
      ).lean();
      const sequences = profiles
        .map(profile => /^TM\d{4}(\d+)$/.exec(profile.matrimonyId))
        .filter(Boolean)
        .map(match => Number(match[1]));
      if (sequences.length) {
        await seedCounterIfNeeded(
          COUNTER_IDS.MATRIMONY,
          sequences.reduce((highest, sequence) => Math.max(highest, sequence), 0)
        );
      }
    }

    for (const collection of Object.keys(manifest.collections)) {
      if (!models[collection] && !report.collections[collection]) {
        report.collections[collection] = {
          collection,
          status: 'failed',
          errors: [{ error: 'Exported Firestore collection has no Mongoose model mapping.' }],
        };
      }
    }

    const failed = Object.values(report.collections).some(result => result.status !== 'ok');
    const errors = Object.values(report.collections).some(result => result.errors?.length);
    report.status = failed || errors ? 'failed' : 'ok';
    const reportPath = path.join(exportDir, options.dryRun ? 'dry-run-report.json' : 'import-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');
    console.log(`Import ${options.dryRun ? 'dry-run' : 'run'} ${report.status}. Report: ${reportPath}`);
    if (report.status !== 'ok') process.exitCode = 1;
    return report;
  } finally {
    if (!options.dryRun && mongoose.connection.readyState !== 0) await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('MongoDB import failed:', err.message);
    process.exitCode = 1;
  });
}

module.exports = {
  main,
  parseArgs,
  resolveExportDir,
  transformDocument,
  importCollection,
  validateExport,
  validateExportFile,
};
