# Verification & QA Testing Checklist

## 1. Automated Unit & Component Suites
- **Cloud Functions (`functions/src/__tests__/stage1..9`)**:
  - Stage 1: Config, constants, environment validation (`stage1.config.test.ts`)
  - Stage 2: Member/Admin RBAC, suspension/reactivation, custom claim checks (`stage2.auth.test.ts`)
  - Stage 3: Draft save/restore, 8-step validation, PII isolation (`stage3.profiles.test.ts`)
  - Stage 4: Storage MIME/size/path ownership guards (`stage4.storage.test.ts`)
  - Stage 5: Razorpay ₹100 server pricing, HMAC verification, webhook idempotency (`stage5.payments.test.ts`)
  - Stage 6: Admin approvals, rejections, member edits, complaints, audit logs (`stage6.admin.test.ts`)
  - Stage 7: Search filters, cursor pagination, recommendations, shortlist (`stage7.search.test.ts`)
  - Stage 8: Contact requests, contact reveal privacy, block/suspension revocation, notifications, 10/24h rate limit (`stage8.contacts.test.ts`)
  - Stage 9: Configurable 10 Porutham engine, `NOT_CONFIGURED` vs `PASS`/`FAIL`/`INDETERMINATE`, privacy & consent, admin versioning (`stage9.horoscope.test.ts`)
- **Frontend (`frontend/src/__tests__/*`)**:
  - Authentication & RBAC route guards (`LoginPage`, `AdminLoginPage`, `RequireMember`, `RequireAdmin`)
  - Bilingual English <-> Tamil toggle & `localStorage` persistence (`I18nContext`)
  - Error boundary & Toast notifications (`ErrorBoundary`, `ToastProvider`)
  - Registration wizard step validation & navigation (`RegistrationWizardPage`)
  - Search & Profile Card PII protection + lazy image loading (`SearchPage`, `ProfileCard`)
  - Contact requests, notifications & horoscope report rendering (`PoruthamReportCard`, `ContactRequestsPage`, `NotificationsPage`, `AdminApprovalsPage`)

## 2. Live Firebase Staging Checklist (Required Before Launch)
- [ ] Run Firebase Emulator Suite (`auth`, `functions`, `firestore`, `storage`) and verify real Firestore/Storage rules evaluation.
- [ ] Verify phone OTP with real Firebase Phone Auth & reCAPTCHA on target domain.
- [ ] Execute ₹100 Razorpay Test Checkout end-to-end, verify webhook delivery, Matrimony ID generation, and HTML receipt download.
- [ ] Verify Chrome DevTools Lighthouse / PWA installability (`manifest.webmanifest`, `sw.js`, `offline.html` offline test, confirm zero private API requests cached in Application -> Cache Storage).
- [ ] Verify responsive viewports: 360px, 390px, 430px, 768px, 1366px, and 1920px in both English and Tamil (`ta`).
