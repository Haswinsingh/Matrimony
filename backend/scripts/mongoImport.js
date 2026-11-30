/**
 * mongoImport.js
 * Imports Firestore-exported JSON files into MongoDB.
 *
 * Usage:
 *   node scripts/mongoImport.js              # live import
 *   node scripts/mongoImport.js --dry-run    # validation only
 *   node scripts/mongoImport.js --collection users  # single collection
 *
 * Safety:
 *   - Idempotent: uses upsert on the legacy Firestore ID field.
 *   - Never deletes existing MongoDB documents.
 *   - Never overwrites existing Matrimony IDs.
 *   - Skips documents already present (by _firestoreId).
 */
'use strict';

require('dotenv').config();
const path = require('path');
const fs   = require('fs');
const mongoose = require('mongoose');

const { connectToDatabase }  = require('../config/database');
const { seedCounterIfNeeded, COUNTER_IDS } = require('../utils/matrimonyId');

// ── Model map (Firestore collection name → Mongoose model) ───────────────────

function getModels() {
  return {
    admins:                require('../models/Admin'),
    appSettings:           require('../models/AppSetting'),
    counters:              require('../models/Counter'),
    users:                 require('../models/User'),
    profiles:              require('../models/Profile'),
    profilePrivate:        require('../models/ProfilePrivate'),
    partnerPreferences:    require('../models/PartnerPreference'),
    horoscopeDetails:      require('../models/HoroscopeDetail'),
    horoscopeCompatibility:require('../models/HoroscopeCompatibility'),
    payments:              require('../models/Payment'),
    eventPayments:         require('../models/EventPayment'),
    eventRegistrations:    require('../models/EventRegistration'),
    eventCheckIns:         require('../models/EventCheckIn'),
    contactRequests:       require('../models/ContactRequest'),
    conversations:         require('../models/Conversation'),
    messages:              require('../models/Message'),
    whatsappConsents:      require('../models/WhatsAppConsent'),
    privacySettings:       require('../models/PrivacySetting'),
    favourites:            require('../models/Shortlist'),        // Firestore 'favourites' → MongoDB 'shortlists'
    recentlyViewed:        require('../models/RecentlyViewed'),
    reports:               require('../models/Report'),
    notifications:         require('../models/Notification'),
    notificationPreferences:require('../models/NotificationPreference'),
    supportInquiries:      require('../models/SupportInquiry'),
    auditLogs:             require('../models/AuditLog'),
    processedWebhookEvents:require('../models/ProcessedWebhookEvent'),
  };
}

// ── Field transformers ────────────────────────────────────────────────────────

/** Convert ISO date strings back to Date objects for Date-typed Mongoose fields. */
function transformDates(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const out = { ...obj };
  const dateFields = [
    'createdAt','updatedAt','lastLoginAt','submittedAt','approvedAt','verifiedAt',
    'respondedAt','registeredAt','cancelledAt','checkedInAt','checkedInIn',
    'lastMessageAt','endedAt','consentedAt','revokedAt','deletedAt','readAt',
    'publishedAt','processedAt','resetAt','calculatedAt','viewedAt',
  ];
  for (const f of dateFields) {
    if (out[f] && typeof out[f] === 'string') out[f] = new Date(out[f]);
  }
  return out;
}

/** Map Firestore document to the equivalent MongoDB document structure. */
function transformDocument(collection, doc) {
  const { _firestoreId, ...rest } = doc;
  const transformed = transformDates(rest);
  transformed.legacyFirestoreId = _firestoreId;

  // ── Collection-specific mapping ──────────────────────────────────────────
  switch (collection) {
    case 'admins':
      transformed.uid = transformed.uid || _firestoreId;
      break;
    case 'users':
      transformed.uid = transformed.uid || _firestoreId;
      break;
    case 'profiles':
      transformed.uid = transformed.uid || _firestoreId;
      break;
    case 'profilePrivate':
      transformed.uid = transformed.uid || _firestoreId;
      break;
    case 'partnerPreferences':
      transformed.uid = transformed.uid || _firestoreId;
      break;
    case 'horoscopeDetails':
      transformed.uid = transformed.uid || _firestoreId;
      break;
    case 'payments':
      transformed.paymentId = transformed.paymentId || _firestoreId;
      transformed.orderId   = transformed.orderId   || _firestoreId;
      transformed.razorpayOrderId = transformed.razorpayOrderId || _firestoreId;
      // Normalize legacy purpose value
      if (transformed.purpose === 'REGISTRATION_FEE') {
        transformed.purpose = 'MATRIMONY_PROFILE_REGISTRATION';
      }
      break;
    case 'eventPayments':
      transformed.paymentId = transformed.paymentId || _firestoreId;
      transformed.orderId   = transformed.orderId   || _firestoreId;
      transformed.razorpayOrderId = transformed.razorpayOrderId || _firestoreId;
      break;
    case 'eventRegistrations':
      transformed.registrationId = transformed.registrationId || _firestoreId;
      break;
    case 'eventCheckIns':
      transformed.checkInId = transformed.checkInId || _firestoreId;
      break;
    case 'contactRequests':
      transformed.requestId = transformed.requestId || _firestoreId;
      break;
    case 'conversations':
      transformed.conversationId = transformed.conversationId || _firestoreId;
      break;
    case 'messages':
      transformed.messageId = transformed.messageId || _firestoreId;
      break;
    case 'whatsappConsents':
      transformed.consentId = transformed.consentId || _firestoreId;
      break;
    case 'notifications':
      transformed.notificationId = transformed.notificationId || _firestoreId;
      break;
    case 'reports':
      transformed.reportId = transformed.reportId || _firestoreId;
      break;
    case 'auditLogs':
      transformed.logId = transformed.logId || _firestoreId;
      break;
    case 'appSettings':
      transformed.settingId = transformed.settingId || _firestoreId;
      break;
    case 'supportInquiries':
      transformed.inquiryId = transformed.inquiryId || _firestoreId;
      break;
    case 'processedWebhookEvents':
      transformed.eventId = _firestoreId;
      break;
    case 'favourites':
      // Firestore doc ID is uid_targetUid
      transformed.legacyId = _firestoreId;
      if (!transformed.ownerUid && _firestoreId.includes('_')) {
        [transformed.ownerUid, transformed.targetUid] = _firestoreId.split('_');
      }
      break;
    case 'recentlyViewed':
      transformed.legacyId = _firestoreId;
      if (!transformed.ownerUid && _firestoreId.includes('_')) {
        [transformed.ownerUid, transformed.targetUid] = _firestoreId.split('_');
      }
      break;
  }

  return transformed;
}

// ── Upsert key per collection (used for idempotent import) ───────────────────

const UPSERT_KEY = {
  admins: 'uid', appSettings: 'settingId', counters: '_id',
  users: 'uid', profiles: 'uid', profilePrivate: 'uid',
  partnerPreferences: 'uid', horoscopeDetails: 'uid',
  horoscopeCompatibility: 'reportId',
  payments: 'razorpayOrderId', eventPayments: 'razorpayOrderId',
  eventRegistrations: 'registrationId', eventCheckIns: 'checkInId',
  contactRequests: 'requestId', conversations: 'conversationId',
  messages: 'messageId', whatsappConsents: 'legacyFirestoreId',
  privacySettings: 'uid', favourites: 'legacyId', recentlyViewed: 'legacyId',
  reports: 'reportId', notifications: 'notificationId',
  notificationPreferences: 'uid', supportInquiries: 'inquiryId',
  auditLogs: 'logId', processedWebhookEvents: 'eventId',
};

// ── Import one collection ─────────────────────────────────────────────────────

async function importCollection(collectionName, Model, dryRun, log) {
  const dataPath = path.join(__dirname, '..', 'migrations', 'data', `${collectionName}.json`);
  if (!fs.existsSync(dataPath)) {
    log.push({ collection: collectionName, status: 'skipped', reason: 'No export file found' });
    console.log(`  ⚠️  ${collectionName}: no export file, skipping`);
    return;
  }

  const docs  = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
  const key   = UPSERT_KEY[collectionName] || 'legacyFirestoreId';
  let inserted = 0, skipped = 0, errors = 0;

  console.log(`  Importing ${collectionName}: ${docs.length} docs…`);

  for (const raw of docs) {
    try {
      const doc = transformDocument(collectionName, raw);
      if (!doc[key]) {
        console.warn(`    ⚠️  Missing upsert key "${key}" for doc ${raw._firestoreId}, skipping`);
        skipped++;
        continue;
      }

      if (dryRun) {
        // Validate without writing
        const instance = new Model(doc);
        const err = instance.validateSync();
        if (err) {
          console.warn(`    ⚠️  Validation error for ${raw._firestoreId}: ${err.message}`);
          errors++;
        }
        continue;
      }

      await Model.findOneAndUpdate(
        { [key]: doc[key] },
        { $setOnInsert: doc },   // only insert if not already present
        { upsert: true, new: false }
      );
      inserted++;
    } catch (err) {
      console.error(`    ❌ ${raw._firestoreId}: ${err.message}`);
      errors++;
    }
  }

  log.push({ collection: collectionName, total: docs.length, inserted, skipped, errors, status: 'done' });
  console.log(`  ✅ ${collectionName}: ${inserted} inserted, ${skipped} skipped, ${errors} errors`);
}

// ── Main ─────────────────────────────────────────────────────────────────────

(async () => {
  const args      = process.argv.slice(2);
  const dryRun    = args.includes('--dry-run');
  const targetCol = args.find(a => a.startsWith('--collection='))?.split('=')[1];

  console.log(dryRun ? '🔍 DRY-RUN mode (no writes)' : '🚀 LIVE import mode');

  try {
    await connectToDatabase();
    const models = getModels();

    const ORDER = [
      'admins','appSettings','counters',
      'users','profiles','profilePrivate','partnerPreferences',
      'horoscopeDetails','horoscopeCompatibility',
      'payments','eventPayments','eventRegistrations','eventCheckIns',
      'contactRequests','conversations','messages',
      'whatsappConsents','privacySettings',
      'favourites','recentlyViewed',
      'reports','notifications','notificationPreferences',
      'supportInquiries','auditLogs','processedWebhookEvents',
    ];

    const collections = targetCol ? [targetCol] : ORDER;
    const log = [];

    for (const col of collections) {
      if (!models[col]) { console.log(`  ⚠️  No model for "${col}", skipping`); continue; }
      await importCollection(col, models[col], dryRun, log);
    }

    // Seed counters so new Matrimony IDs are higher than any migrated ID
    if (!dryRun) {
      const Profile = require('../models/Profile');
      const maxId   = await Profile.findOne({ matrimonyId: { $ne: null } })
                        .sort({ matrimonyId: -1 }).lean();
      if (maxId?.matrimonyId) {
        const seq = parseInt(maxId.matrimonyId.slice(6), 10) || 0;
        await seedCounterIfNeeded(COUNTER_IDS.MATRIMONY, seq);
        console.log(`\nℹ️  Counter seeded to ${seq} based on highest migrated matrimonyId: ${maxId.matrimonyId}`);
      }
    }

    // Write report
    const reportPath = path.join(__dirname, '..', 'migrations', 'data', 'import-report.json');
    fs.writeFileSync(reportPath, JSON.stringify({ runAt: new Date().toISOString(), dryRun, log }, null, 2));
    console.log(`\n✅ Import ${dryRun ? 'validation' : 'complete'}. Report: ${reportPath}`);

  } catch (err) {
    console.error('❌ Import failed:', err.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
})();
