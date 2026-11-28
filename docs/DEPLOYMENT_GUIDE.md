# Deployment & Configuration Guide

## 1. Prerequisites
- Node.js 20+ (backend `functions/package.json` targets Node 20 runtime).
- Firebase CLI (`npm install -g firebase-tools`) logged into target Blaze-plan Firebase project.
- Java JRE 11+ (required locally if running Firebase Emulator Suite).
- Razorpay account with Live/Test API Keys and Webhook secret.

## 2. Environment Variables Setup
1. **Frontend (`frontend/.env.local`)** — public client config only (copied from `frontend/.env.example`):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_APPCHECK_SITE_KEY` (optional reCAPTCHA v3 App Check site key)
   - `VITE_RAZORPAY_KEY_ID` (public Key ID only; **never** add secret keys to `VITE_*`)
   - `VITE_USE_FIREBASE_EMULATORS=false`

See [FIREBASE_SETUP_GUIDE.md](file:///d:/kavin/matrimony/docs/FIREBASE_SETUP_GUIDE.md) for detailed Firebase Console, App Check, Blaze plan, and Emulator Suite prerequisites.

2. **Backend Secrets (Firebase Secret Manager)**:
   ```bash
   firebase functions:secrets:set RAZORPAY_KEY_SECRET --project <PROJECT_ID>
   firebase functions:secrets:set RAZORPAY_WEBHOOK_SECRET --project <PROJECT_ID>
   ```
   Also set non-secret runtime environment values (`RAZORPAY_KEY_ID`, `APP_BASE_URL`) in `functions/.env.<PROJECT_ID>` or Cloud Functions environment configuration.

## 3. Build & Verification Before Deploy
```bash
cd functions
npm ci && npm run typecheck && npm run build && npm test

cd ../frontend
npm ci && npm run typecheck && npm run build && npm test
```

## 4. Firebase Deployment Order
1. **Copy/configure `firebase/.firebaserc`** from `firebase/.firebaserc.example`.
2. **Deploy Security Rules & Composite Indexes first**:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes,storage --config firebase/firebase.json
   ```
3. **Deploy Cloud Functions**:
   ```bash
   firebase deploy --only functions --config firebase/firebase.json
   ```
4. **Deploy Frontend Hosting**:
   ```bash
   firebase deploy --only hosting --config firebase/firebase.json
   ```

## 5. Post-Deploy Initialization
1. **Provision First Super Admin**: Execute `functions/src/scripts/provisionFirstAdmin.ts` against target project with service account credentials, then verify sign-in at `/admin/login`.
2. **Initialize Platform & Billing Settings**: Sign into Admin Portal -> `/admin/settings` and verify ₹100 registration fee (`appSettings/billing`).
3. **Configure Verified Porutham Rules**: Go to `/admin/horoscope-rules` and populate only owner-approved Panchangam tables with source citations and versions.
4. **Configure Razorpay Webhook**: Register `https://asia-south1-<PROJECT_ID>.cloudfunctions.net/razorpayWebhook` in Razorpay Dashboard for `payment.captured` and `payment.failed` events using `RAZORPAY_WEBHOOK_SECRET`.
5. **Cloud Scheduler Backups**: Enable daily Firestore exports as specified in `docs/BACKUP_AND_RECOVERY.md`.
