# MongoDB Migration Progress

Last updated: 2026-11-30

## Phase results

| Phase | Result | Evidence and remaining work |
|---|---|---|
| 1. Database models | **PASS — source coverage** | The known Firestore inventory maps to Mongoose models, including `profileInterests` and `presence`. The model test checks mappings and destination collection names. Live index creation and data validation still require a connected staging MongoDB. |
| 2. Firestore migration | **BLOCKED — live run** | Native backup, JSON export, dry-run, import, checksum/count checks, identity/payment verification, reports, and Mongo-only rollback are implemented. Unit tests cover dry-run and repeat-import behavior. No Firestore export/backup or MongoDB import has run; no source records have been migrated or verified. |
| 3. Real-time messaging | **PARTIAL** | Socket.IO Firebase-token authentication, active-user checks, authorized rooms, persistence integration, message/receipt events, presence/unread support, and cursor pagination are implemented. Unit tests cover conversation authorization and attachment URL/path validation. A deployed Socket.IO end-to-end/reconnect test has not run. Storage rules still consult legacy Firestore user/conversation documents. |
| 4. Android integration | **BLOCKED** | This checkout has no Android source tree or Gradle wrapper. No Android API URL or Android build can be verified. Website screens also still use Firebase callable operations; backend service availability alone does not mean the whole client is migrated. |
| 5. Payment validation | **PARTIAL** | Separate ₹100 matrimony and event payment order paths (event default ₹50), raw-body Razorpay webhook signature checks, amount/currency checks, and duplicate identifiers are implemented. Signature tests pass. No Razorpay test order/webhook/refund has been exercised; cumulative partial refunds are not implemented. |
| 6. Security | **PARTIAL** | Source checks include Firebase-token and admin guards, private profile separation, bounded/validated query inputs, rate limiting, payment signature checks, messaging authorization, and Firebase Storage URL/path validation. No live credential-backed security test or independent penetration test has run. Storage authorization must be reconciled with the Firestore-to-MongoDB cutover. |
| 7. Deployment | **PARTIAL** | Development/staging/production guidance and a single-instance Render blueprint are present. No host, Atlas cluster, secrets, CORS origins, webhook, or production Android URL has been configured or verified. |
| 8. Final testing | **PASS — local checks only** | Backend tests: 36 passed, 3 integration tests skipped. Frontend production build passed; frontend tests: 9 passed. Firebase Functions typecheck passed. Backend JavaScript syntax checks passed. Live integrations and Android remain blocked as above. |

## Key implementation files

- Backend models, API routes, Firebase middleware, database setup, migration scripts, payment verification, Socket.IO service, and focused tests are under `backend/`.
- Frontend API/auth/realtime service changes are under `frontend/src/services/` and `frontend/src/context/`.
- Migration, schema, Android blocker, and deployment instructions are under `docs/`.
- `render.yaml` describes an unprovisioned persistent backend service.

## Credentials and environment status

At the last local check, none of `MONGODB_URI`, Firebase Admin credentials, Razorpay credentials, or `FIRESTORE_BACKUP_GCS_BUCKET` was present in the process environment. No Android directory or Gradle wrapper was present. Values were checked for presence only; no secrets were displayed.

Therefore:

- No live MongoDB ping or claim of connectivity is made.
- No Firestore export, native backup, import, or record-count verification is claimed.
- Firestore data has not been deleted or modified by the migration tooling.
- Production traffic must not be switched to MongoDB.

## Required release gates

1. Provision staging Firestore backup permissions, Firebase Admin, Atlas replica-set database, and Razorpay test credentials.
2. Resolve how Firebase Storage rules authorize uploads/downloads after conversation and user records move to MongoDB; test image size/type and member authorization with the actual bucket.
3. Run native backup → JSON export → dry-run → staging import → count, Matrimony ID, and payment-history verification; review the generated report and rollback preview.
4. Run live API, Socket.IO reconnect/message/receipt, Razorpay captured/failed/duplicate/refund, and Atlas transaction tests.
5. Migrate remaining website callable workflows; restore the Android project and then migrate/build it against environment-specific API URLs.
6. Configure staging/production secrets, exact CORS origins, webhook URL, and health check; only consider cutover after all release gates pass.
