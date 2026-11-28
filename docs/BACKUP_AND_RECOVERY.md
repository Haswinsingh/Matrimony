# Backup, Recovery & Audit Retention Plan

## 1. Cloud Firestore Backups
- **Automated Daily Exports**: Configure Google Cloud Scheduler + Cloud Firestore managed export (`gcloud firestore export gs://<PROJECT_ID>-firestore-backups/daily/`) running daily at 02:00 IST.
- **Retention Policy**:
  - Daily backups retained for 30 days.
  - Monthly snapshots retained for 12 months in Nearline/Coldline GCS bucket with Bucket Lock / Object Versioning enabled.
- **Recovery Procedure**:
  1. Identify latest clean backup timestamp before incident.
  2. Test restore into staging Firebase project first to verify integrity.
  3. Execute `gcloud firestore import gs://<PROJECT_ID>-firestore-backups/daily/<TIMESTAMP>` (full or collection-scoped such as `--collection-ids=profiles,payments`).

## 2. Cloud Storage Backups
- Enable **Object Versioning** on the Firebase Storage bucket for `profile-photos/`, `horoscopes/`, and `receipts/`.
- Lifecycle rule: retain noncurrent object versions for 90 days to recover from accidental deletion or corruption.

## 3. Payment & Financial Reconciliation
- `payments` records and `auditLogs` are append/transition-audited and never deleted.
- In case of client drop-off after payment, Razorpay `payment.captured` webhooks reconcile missed verifications automatically, and admins have a server-backed reconciliation check against Razorpay Orders API.

## 4. Recovery Objectives
- **RPO (Recovery Point Objective)**: <= 24 hours for full Firestore snapshot (<= 1 minute for Razorpay webhook-reconciled payment state).
- **RTO (Recovery Time Objective)**: <= 2 hours for full collection restore and Cloud Functions redeployment.
