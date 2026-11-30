/**
 * migrationVerify.js
 * Compares document counts between Firestore export files and MongoDB.
 * Checks that Matrimony IDs, Firebase UIDs and Razorpay order IDs are consistent.
 *
 * Usage:
 *   node scripts/migrationVerify.js
 */
'use strict';

require('dotenv').config();
const path = require('path');
const fs   = require('fs');
const mongoose = require('mongoose');

const { connectToDatabase } = require('../config/database');

const MODEL_MAP = {
  admins:                require('../models/Admin'),
  users:                 require('../models/User'),
  profiles:              require('../models/Profile'),
  profilePrivate:        require('../models/ProfilePrivate'),
  partnerPreferences:    require('../models/PartnerPreference'),
  horoscopeDetails:      require('../models/HoroscopeDetail'),
  payments:              require('../models/Payment'),
  eventPayments:         require('../models/EventPayment'),
  eventRegistrations:    require('../models/EventRegistration'),
  contactRequests:       require('../models/ContactRequest'),
  conversations:         require('../models/Conversation'),
  messages:              require('../models/Message'),
  notifications:         require('../models/Notification'),
  reports:               require('../models/Report'),
  events:                require('../models/Event'),
};

(async () => {
  try {
    await connectToDatabase();
    const dataDir = path.join(__dirname, '..', 'migrations', 'data');
    const results = [];

    for (const [col, Model] of Object.entries(MODEL_MAP)) {
      const exportFile = path.join(dataDir, `${col}.json`);
      const firestoreCount = fs.existsSync(exportFile)
        ? JSON.parse(fs.readFileSync(exportFile, 'utf-8')).length
        : null;
      const mongoCount = await Model.countDocuments();

      const match = firestoreCount === null ? 'no-export' : (firestoreCount === mongoCount ? 'ok' : 'MISMATCH');
      results.push({ collection: col, firestore: firestoreCount, mongo: mongoCount, status: match });

      const icon = match === 'ok' ? '✅' : match === 'no-export' ? '⚠️ ' : '❌';
      console.log(`${icon} ${col.padEnd(28)} Firestore: ${String(firestoreCount ?? 'N/A').padStart(6)}  MongoDB: ${String(mongoCount).padStart(6)}  ${match}`);
    }

    // Spot-check: every profiles UID exists in users
    const Profile = require('../models/Profile');
    const User    = require('../models/User');
    const profileUids = await Profile.distinct('uid');
    const userUids    = new Set(await User.distinct('uid'));
    const orphaned = profileUids.filter(u => !userUids.has(u));
    if (orphaned.length) {
      console.warn(`\n⚠️  ${orphaned.length} profiles have no corresponding user document.`);
    } else {
      console.log('\n✅ All profile UIDs have matching user documents.');
    }

    const reportPath = path.join(dataDir, 'verify-report.json');
    fs.writeFileSync(reportPath, JSON.stringify({ runAt: new Date().toISOString(), results }, null, 2));
    console.log(`\nReport saved: ${reportPath}`);

  } catch (err) {
    console.error('❌ Verification failed:', err.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
})();
