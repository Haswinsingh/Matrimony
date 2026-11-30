# MongoDB Backend Deployment

## Current hosting findings

- The website is configured for Firebase Hosting in `firebase/firebase.json`.
- No Vercel configuration or Android/Gradle project is present in this repository.
- Express and Socket.IO require a persistent backend process. Firebase Hosting rewrites and serverless functions are not the configured Socket.IO host.
- `render.yaml` provides a dedicated Render Node web service. Keep it at one instance until a cross-instance Socket.IO adapter is configured.

## Development

1. Copy `backend/.env.example` to `backend/.env` and set development-only credentials.
2. Set `VITE_API_BASE_URL=http://localhost:4000` in `frontend/.env.local`.
3. Start the API with `cd backend; npm run dev`.
4. Start the website with `cd frontend; npm run dev`.

## Staging and production

Create separate Atlas databases/clusters and separate Render services for staging and production. Configure secret variables in the hosting dashboard, never in the repository:

- `MONGODB_URI` – use a least-privilege application database user; restrict Atlas network access to the service egress range where supported.
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` – server-only Firebase Admin service account with minimum required permissions.
- `FIREBASE_STORAGE_BUCKET` – exact default Firebase Storage bucket name, required to validate chat attachment download URLs.
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` – use Razorpay test credentials in staging and live credentials only in production.
- `ALLOWED_ORIGINS` – comma-separated exact HTTPS website origins.

Deploy the Render blueprint, wait for a passing `/api/health` check, and set the website's build-time `VITE_API_BASE_URL` to that environment's HTTPS service URL. Then build and deploy the frontend to Firebase Hosting using the configured project's Firebase CLI.

Configure the Razorpay webhook URL as:

`https://<backend-host>/api/payments/webhook`

Subscribe to captured, failed, and refund lifecycle events supported by the account. The webhook secret must match the backend `RAZORPAY_WEBHOOK_SECRET`.

Socket.IO uses authenticated WebSocket connections. The backend's one-instance deployment avoids cross-instance room inconsistency. Do not increase Render instances until a Redis Socket.IO adapter and its secret configuration are implemented and tested.

Event seat reservation and registration use a MongoDB transaction; use an Atlas replica set or another transaction-capable MongoDB deployment. Verify the transaction path against the staging cluster before accepting registrations.

Chat attachment validation checks that the Firebase download URL and object path match the configured bucket, conversation, and sender. The current Firebase Storage rules authorize chat uploads by reading user and conversation documents from Firestore. Keep those authorization records available and consistent during migration, or replace and test that authorization model before removing them; MongoDB cannot be queried directly by Firebase Storage rules.

## Android

There is currently no `android/`, Capacitor config, or Gradle project in this checkout. Do not build or configure an Android API URL by creating a replacement app. When the existing Capacitor Android project is restored, set the same environment-specific backend HTTPS URL for its production build and keep Firebase Authentication, Storage, and FCM configuration intact. Never ship a localhost API URL in a release.

## Release gate

Do not direct production users to the API until Atlas connectivity, Firebase token checks, Razorpay test webhooks, staging data verification, and rollback readiness are confirmed. A configured deployment file is not proof of connectivity or successful cutover.
