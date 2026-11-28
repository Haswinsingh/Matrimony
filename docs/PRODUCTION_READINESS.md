# Production Readiness & Security Audit Report

## 1. Architecture & Privacy Controls
- **PII & Private Birth Isolation**:
  - `profiles/{uid}` contains searchable non-PII summaries only.
  - `profilePrivate/{uid}` isolates mobile number, WhatsApp number, email, exact DOB, parent names, and family address (direct reads strictly restricted to owner and active admins).
  - `horoscopeDetails/{uid}` isolates `birthDate`, `birthTime`, `birthPlace`, `horoscopeDocPath`, and `doshamDetails`; peer compatibility endpoints (`calculateHoroscopeCompatibility`, `getHoroscopeCompatibility`) obey `horoscopeVisibility` (`MEMBERS` | `AUTHORIZED_ONLY` | `HIDDEN`) and `allowCompatibilityCheck` without returning private birth fields.
  - `contactRequests` mutations, `reports`, and `notifications` creation execute exclusively server-side through Cloud Functions v2.

## 2. Security Audit Checklist
| Area | Control | Status |
|---|---|---|
| **Client Secrets** | Only public `VITE_FIREBASE_*` and public `VITE_RAZORPAY_KEY_ID` are permitted in `frontend/` | Verified |
| **Server Secrets** | `RAZORPAY_KEY_SECRET` & `RAZORPAY_WEBHOOK_SECRET` stored via Firebase Secret Manager (`functions/src/config/secrets.ts`) | Configured |
| **Razorpay Integrity** | Server-side fee (`appSettings/billing`, default 10000 paise), HMAC-SHA256 signature verification, webhook replay protection | Implemented |
| **Admin RBAC** | Dual check: Custom Claim `role === 'ADMIN'` + active `admins/{uid}` document verified via `requireActiveAdmin` & Firestore rules | Implemented |
| **Firestore Rules** | Default-locked sensitive collections (`payments`, `admins`, `auditLogs`, `counters`, `processedWebhookEvents`, `rateLimits`, `supportInquiries`) | Implemented |
| **Storage Rules** | Owner-scoped paths (`profile-photos/{uid}`, `horoscopes/{uid}` <= 10 MB PDF/image), Cloud Functions signed URLs only for horoscopes | Implemented |
| **PWA Cache Safety** | Service worker (`sw.js`) caches only same-origin static shell & `/assets/*`; never caches external Firebase/Razorpay origins or private API/horoscope paths | Implemented |

## 3. PWA & Android (Capacitor) Readiness Assessment
- **PWA**: Configured with `manifest.webmanifest`, PNG icons (`192x192`, `512x512`, `maskable`, `apple-touch-icon`), bilingual `offline.html`, update notification & `beforeinstallprompt` manager (`PwaManager.tsx`).
- **Capacitor Android Packaging**: The responsive React + Vite SPA (`frontend/dist`) is directly wrap-ready for `@capacitor/android` (`com.tamilmatrimony.app`) without requiring a separate rewrite. Because no native Gradle/Android SDK environment exists in this workspace, native Android binaries were not generated in Stage 10; adding Capacitor later requires only initializing Capacitor against `webDir: "dist"`, adding `@capacitor/push-notifications` + `google-services.json`, and building the signed AAB in Android Studio.

## 4. Unresolved Operational Prerequisites & Risks
1. **Live Firebase & Emulator Verification**: Cloud Functions & rules tests ran with mocked `firebase-admin` stores; live Firebase Emulator Suite and staging deployment testing are still required before public launch.
2. **Owner-Approved Porutham Rules**: All 10 Poruthams in `appSettings/horoscopeRules` safely default to `NOT_CONFIGURED`; an active administrator must enter and approve verified Panchangam rule tables via `/admin/horoscope-rules`.
3. **Razorpay Live Keys & Webhook Registration**: Production Razorpay live key/secret and webhook endpoint (`razorpayWebhook`) must be configured on the target Firebase project.
4. **First Super Admin Provisioning**: Run `functions/src/scripts/provisionFirstAdmin.ts` using Firebase Admin credentials before signing into `/admin/login`.
