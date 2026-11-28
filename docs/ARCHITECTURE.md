# Tamil Community Matrimony Platform — System Architecture

## 1. Executive Overview

This platform is a production-grade Tamil Community Matrimony system built across **Web (Responsive SPA)**, **Installable PWA**, and **Android (Capacitor)** using a shared React + TypeScript codebase backed by **Firebase (Auth, Firestore, Storage, Cloud Functions v2, FCM)** and **Razorpay** for server-verified payments.

---

## 2. High-Level Architecture

```
+-----------------------------------------------------------------------+
|                           CLIENT LAYER                                |
|  Web Browser (Desktop/Mobile)  |  Installed PWA  |  Android (Capacitor) |
|  React 18+ / TypeScript / Vite / Tailwind CSS / RHF + Zod / i18n     |
+-----------------------------------------------------------------------+
         |                         |                         |
         | Firebase SDK            | HTTPS Callable / REST   | FCM
         v                         v                         v
+-------------------+   +-----------------------+   +-------------------+
| Firebase Auth     |   | Cloud Functions (v2)  |   | Firebase Cloud    |
| - Phone OTP       |   | - Auth / Role Guard   |   | Messaging (FCM)   |
| - Email/Password  |   | - Registration Submit |   | - Web Push        |
| - Custom Claims   |   | - Razorpay Orders     |   | - Android Push    |
+-------------------+   | - Razorpay Verify     |   +-------------------+
                        | - Razorpay Webhook    |
+-------------------+   | - Matrimony ID Gen    |
| Cloud Storage     |   | - Contact Reveal API  |
| - Profile Photos  |   | - Matching Engine     |
| - Horoscope PDFs  |   | - Admin Actions       |
| - Payment Receipts|   +-----------------------+
+-------------------+               |
                                    v
                        +-----------------------+
                        | Cloud Firestore       |
                        | - 13 Core Collections |
                        | - Private PII Split   |
                        | - Audit Logs          |
                        +-----------------------+
                                    |
                                    v
                        +-----------------------+
                        | Razorpay Gateway      |
                        | - Order API           |
                        | - Checkout Modal      |
                        | - Webhook Events      |
                        +-----------------------+
```

---

## 3. Core Architectural Decisions

### 3.1 Strict PII & Privacy Isolation (Firestore Document-Level Security)
Cloud Firestore security rules operate at the **document level**, not the field level. Storing phone numbers, email addresses, exact street addresses, or private family income in the same `profiles/{uid}` document used for Bride/Groom search would expose PII to any authenticated searcher.

**Solution:** Split profile data into:
1. **`profiles/{uid}`** (Discoverable Profile Document): Contains Matrimony ID, non-sensitive demographics, career summary, height, Rasi/Nakshatra/Lagnam, photo URLs, verification badge, and `status`/`isDiscoverable`. Readable by authenticated approved members only when `status === 'APPROVED'` and `isDiscoverable === true` (and by the owner or `ADMIN`).
2. **`profilePrivate/{uid}`** (Restricted PII Document): Contains mobile number, email, exact birth time/coordinates if restricted, full family address, WhatsApp opt-in number, and contact visibility settings. Readable **only** by the profile owner and `ADMIN`. Revealed to another member **only** via a Cloud Function (`getContactDetails`) after verifying an `ACCEPTED` contact request and confirming neither user has blocked the other.

### 3.2 Role-Based Access Control (RBAC)
Three mutually exclusive primary roles enforced via **Firebase Custom Claims** (`role: 'BRIDE' | 'GROOM' | 'ADMIN'`) and verified against Firestore `admins/{uid}` for admin operations:
- **`BRIDE`** / **`GROOM`**: Assigned during registration or profile setup via server-validated callable function; cannot self-elevate to `ADMIN`.
- **`ADMIN`**: Provisioned exclusively via Firebase Admin SDK / super-admin Cloud Function with `admins/{uid}` record + custom claim `role: 'ADMIN'`. Separate login portal (`/admin/login`) that rejects non-admin accounts immediately after sign-in.

### 3.3 Profile Lifecycle & Registration State Machine
```
[DRAFT] (Steps 1-6 saved incrementally in Firestore)
   |
   | User initiates payment (Step 7)
   v
[PENDING_PAYMENT] (Razorpay order created server-side)
   |
   | Razorpay signature verified OR webhook payment.captured verified
   v
[PENDING_APPROVAL] (Unique Matrimony ID assigned atomically; Step 8 confirmation)
   |
   +---> Admin Approves ---> [APPROVED] (isDiscoverable = true, appears in search)
   |
   +---> Admin Rejects  ---> [REJECTED] (reason stored, user can edit & resubmit)

From [APPROVED]:
   +---> Admin Suspends     ---> [SUSPENDED] (hidden from search, blocked from actions)
   +---> User/Admin Deact.  ---> [DEACTIVATED] (hidden from search, reversible)
```
**Invariant:** A profile **never** transitions to `PENDING_APPROVAL` or `APPROVED` from client-side state or unverified Razorpay client callbacks.

### 3.4 Payment Architecture (Razorpay ₹100 Registration Fee)
1. Client calls `createRegistrationOrder` (Firebase Callable Function).
2. Function validates user auth, checks profile completeness (Steps 1–6), checks no already-paid `CAPTURED` payment exists for registration, reads fee (`100` INR = `10000` paise) from `appSettings/billing` (never trusts client amount), calls Razorpay Orders API, stores `payments/{orderId}` with `status: 'CREATED'`.
3. Client opens Razorpay Checkout with `order_id` and public `RAZORPAY_KEY_ID`.
4. On checkout completion, client calls `verifyRegistrationPayment` with `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature`.
5. Function computes HMAC-SHA256 using `RAZORPAY_KEY_SECRET` (stored in Firebase Secrets / Cloud Functions environment), verifies signature, runs a Firestore transaction with idempotency check (`payment.status !== 'CAPTURED'`), marks `payments/{orderId}` as `CAPTURED`, generates receipt metadata, assigns unique Matrimony ID if missing, updates `profiles/{uid}` to `PENDING_APPROVAL`, writes `auditLogs`, and queues notification.
6. `razorpayWebhook` HTTP endpoint verifies `x-razorpay-signature` using `RAZORPAY_WEBHOOK_SECRET`, handles `payment.captured` and `payment.failed` idempotently so interrupted client sessions still reconcile reliably.

### 3.5 Search & Indexing Strategy
- Separate routes `/brides` (`gender == 'FEMALE'`) and `/grooms` (`gender == 'MALE'`).
- Firestore queries always enforce `status == 'APPROVED'` and `isDiscoverable == true`.
- Composite indexes defined in `firebase/firestore.indexes.json` cover gender + status + discoverable + common sort/filter combinations (`age`, `heightCm`, `annualSalary`, `rasi`, `nakshatra`, `nativeDistrict`, `workLocation`).
- Multi-field keyword and cross-range filtering uses indexed Firestore primary filters + cursor pagination (`limit` + `startAfter`), with deterministic secondary filtering on normalized tokens and a Cloud Function fallback for complex Matrimony ID / multi-criteria queries so no unapproved profiles are ever queried.

### 3.6 Horoscope & Recommendation Engines
- **Horoscope Interface**: Traditional South Indian 12-house square grid for **Rasi** and **Navamsam** charts (4x4 outer ring of 12 houses + center metadata panel), plus Rasi, Nakshatra, Lagnam, Gothram, Birth Date, Exact Birth Time, Birthplace, and Jathagam document preview/download (Storage signed/authorized access).
- **Configurable Porutham Engine**: Reads rules and compatibility tables from `appSettings/horoscopeRules` (configured by administrators—never hardcoded invented astrology claims). Evaluates each enabled Porutham criterion, outputs pass/partial/fail + human-readable explanation (Tamil & English), and always displays an explicit informational disclaimer.
- **Partner Recommendation Engine**: Evaluates Age, Education, Occupation, Salary, Location, Family preferences, and Horoscope preferences against `partnerPreferences/{uid}`. Produces weighted compatibility percentage, matched criteria, unmatched criteria, and transparent reasons, paired with a non-guarantee disclaimer.

### 3.7 Multilingual Architecture (Tamil + English)
- Typed translation dictionaries (`ta` and `en`) covering navigation, landing pages, 8-step registration wizard, Zod validation error messages, horoscope labels, status badges, notifications, and admin workflows.
- Language preference persisted in `users/{uid}.preferredLanguage` (for signed-in users) and local preference for public visitors, switchable at any time from the header navbar.
- Unicode Tamil typography loaded via Google Fonts / self-hosted `Noto Sans Tamil` & `Noto Serif Tamil` alongside `Plus Jakarta Sans` / `Playfair Display`.

### 3.8 PWA & Capacitor Android Packaging
- **PWA**: Web App Manifest (`#7B1835` theme color, `#FFFDF8` background), adaptive maskable icons, offline fallback page (`/offline.html`), intelligent install prompt banner, Service Worker caching static shell (never caching private Firestore/authenticated PII responses).
- **Android**: Capacitor configuration (`com.tamilmatrimony.app`), Android splash screen & launcher icons, FCM push notification bridge (`@capacitor/push-notifications`), safe-area insets for mobile viewports.
