/**
 * Removes only MongoDB documents imported from a Firestore snapshot.
 * This script never deletes or changes Firestore data.
 */
'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const { connectToDatabase } = require('../config/database');
const { MODEL_NAMES, loadModels } = require('./migrationUtils');

async function main(args = process.argv.slice(2)) {
  const dryRun = args.includes('--dry-run');
  const confirmed = args.includes('--confirm');
  const collectionArg = args.find(arg => arg === '--collection')
    ? args[args.indexOf('--collection') + 1]
    : args.find(arg => arg.startsWith('--collection='))?.slice(13);

  if (!dryRun && !confirmed) {
    throw new Error('Live rollback requires --confirm. Use --dry-run to preview first.');
  }
  if (collectionArg && !MODEL_NAMES[collectionArg]) {
    throw new Error(`Unknown collection "${collectionArg}".`);
  }

  await connectToDatabase();
  try {
    const models = loadModels();
    const collections = collectionArg ? [collectionArg] : Object.keys(MODEL_NAMES);
    const results = [];
    for (const collection of collections) {
      const rawCollection = models[collection].collection;
      const filter = { legacyFirestoreId: { $exists: true } };
      const count = await rawCollection.countDocuments(filter);
      const result = { collection, count, deleted: 0 };
      if (!dryRun && count) {
        const deleted = await rawCollection.deleteMany(filter);
        result.deleted = deleted.deletedCount;
      }
      results.push(result);
      console.log(`${collection}: ${count} imported records${dryRun ? '' : `, deleted ${result.deleted}`}`);
    }
    return { dryRun, results };
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('MongoDB rollback failed:', err.message);
    process.exitCode = 1;
  });
}

module.exports = { main };
