/**
 * migrationRollback.js
 * Removes documents that were inserted during migration (identified by legacyFirestoreId).
 * Preserves documents that existed before the migration (no legacyFirestoreId).
 *
 * Usage:
 *   node scripts/migrationRollback.js --collection users
 *   node scripts/migrationRollback.js              # all collections
 *   node scripts/migrationRollback.js --dry-run    # preview only
 *
 * IMPORTANT: This does NOT restore Firestore. Run only if the migration must be undone.
 */
'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const { connectToDatabase } = require('../config/database');

const MODELS = {
  admins:                require('../models/Admin'),
  users:                 require('../models/User'),
  profiles:              require('../models/Profile'),
  profilePrivate:        require('../models/ProfilePrivate'),
  partnerPreferences:    require('../models/PartnerPreference'),
  horoscopeDetails:      require('../models/HoroscopeDetail'),
  payments:              require('../models/Payment'),
  eventPayments:         require('../models/EventPayment'),
  eventRegistrations:    require('../models/EventRegistration'),
  eventCheckIns:         require('../models/EventCheckIn'),
  contactRequests:       require('../models/ContactRequest'),
  conversations:         require('../models/Conversation'),
  messages:              require('../models/Message'),
  notifications:         require('../models/Notification'),
  reports:               require('../models/Report'),
};

(async () => {
  const args      = process.argv.slice(2);
  const dryRun    = args.includes('--dry-run');
  const targetCol = args.find(a => a.startsWith('--collection='))?.split('=')[1];

  console.log(dryRun ? '🔍 DRY-RUN rollback (no deletes)' : '⚠️  LIVE rollback');

  await connectToDatabase();

  const cols = targetCol ? { [targetCol]: MODELS[targetCol] } : MODELS;

  for (const [col, Model] of Object.entries(cols)) {
    if (!Model) { console.log(`No model for "${col}"`); continue; }
    const count = await Model.countDocuments({ legacyFirestoreId: { $exists: true } });
    console.log(`  ${col}: ${count} docs with legacyFirestoreId`);
    if (!dryRun && count > 0) {
      const result = await Model.deleteMany({ legacyFirestoreId: { $exists: true } });
      console.log(`  ✅ Deleted ${result.deletedCount} migrated docs from ${col}`);
    }
  }

  await mongoose.disconnect();
  console.log(dryRun ? '\nDry-run complete (nothing deleted).' : '\nRollback complete.');
})();
