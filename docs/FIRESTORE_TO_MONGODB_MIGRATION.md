# Firestore to MongoDB Migration Runbook

All commands below run from `backend/`. The migration process reads Firestore and writes MongoDB only; it never deletes or changes Firestore documents.

## 1. Native Firestore backup

Configure `FIREBASE_PROJECT_ID`, `FIRESTORE_BACKUP_GCS_BUCKET=gs://<bucket>` and authenticate `gcloud` with permission to export the project. Run:

```powershell
npm run migration:backup
```

The script runs the native Firestore managed export to a timestamped GCS path. Confirm the command reports completion before proceeding.

## 2. Logical JSON export

Configure Firebase Admin credentials in `backend/.env`, then run:

```powershell
npm run migration:export
```

The exporter enumerates all top-level Firestore collections plus the known application collection inventory, pages documents by document ID, preserves each Firestore ID as `_firestoreId`, converts Firestore timestamps to ISO values, and writes a timestamped JSON snapshot with per-file SHA-256 hashes and record counts under `backend/migrations/data/exports/`.

The directory is ignored by Git because it may contain private member information. Store exports with restricted access and retention controls.

## 3. Dry-run, import, and verification

Set `MONGODB_URI` to the intended non-production/staging database first:

```powershell
npm run migration:import:dryrun
npm run migration:import
npm run migration:verify
```

The importer selects the newest export unless `--export-dir <path>` is supplied. Dry-run validates all documents against models without connecting or writing to MongoDB. Live import checks checksums and manifest counts, refuses to overwrite existing records, records the Firestore document ID in `legacyFirestoreId`, detects duplicate exported IDs/business keys, and seeds the Matrimony ID counter using `$max` so it cannot decrease. Every run writes a report next to its source export.

Verification checks source ID/business identity matches, profile Matrimony IDs, payment order IDs and financial fields, collection counts, and unmapped collections. A report with `FAIL` blocks cutover. Resolve all missing records and mismatches before re-running.

## 4. Rollback

Preview first:

```powershell
npm run migration:rollback -- --dry-run
```

The destructive MongoDB-only rollback requires a deliberate confirmation:

```powershell
npm run migration:rollback -- --collection users --confirm
```

It deletes only MongoDB documents carrying `legacyFirestoreId`. It does not roll back or delete Firestore data. Keep the native GCS export and JSON snapshot until the migration is accepted.

## Mapped collections

The migration inventory includes users, profiles, profile-private data, preferences, horoscopes, payments, event payments/registrations/check-ins, contact requests, conversations, messages, WhatsApp consents, privacy settings, presence, events, favourites, recently viewed, profile interests, reports, notifications/preferences, admins, app settings, audit logs, counters, rate limits, support inquiries, processed webhooks, and blocked members.

Any collection found in a live Firestore export without a Mongoose mapping is reported as a blocker rather than silently ignored.

## Safety limitations

No live database credentials are stored in the repository. Do not use production until the backup, import, verification, application tests, and rollback preview have passed in staging. No live migration has been performed as part of this source change.
