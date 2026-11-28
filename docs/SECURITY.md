# Security Requirements & Controls

## 1. Authentication & Role Enforcement
1. **No Self-Privilege Escalation**:
   - Users can never write `role: 'ADMIN'` to `users/{uid}` or create documents in `admins/{uid}` from the client.
   - `BRIDE` / `GROOM` roles are assigned through a validated Cloud Function (`initializeUserProfile`) or locked at creation in Firestore rules (`role in ['BRIDE', 'GROOM']`).
   - `ADMIN` privileges require BOTH a Firebase Auth Custom Claim (`request.auth.token.role == 'ADMIN'`) AND an active `admins/{uid}` document (`active == true`).
2. **Admin Portal Isolation**:
   - Admin UI lives under `/admin/*` with `/admin/login`.
   - Upon login at `/admin/login`, the client refreshes the ID token and verifies `role === 'ADMIN'` + `admins/{uid}` active status; non-admins are immediately signed out with an unauthorized error.
3. **Session & Persistence**:
   - Firebase Auth manages secure token refresh; no sensitive session tokens or role overrides are stored in `localStorage`.

---

## 2. Firestore Security Rules Matrix
- **`profiles/{uid}`**:
  - `read`: Allowed if `isAdmin()`, or `isOwner(uid)`, or (`isSignedIn()` && `resource.data.status == 'APPROVED'` && `resource.data.isDiscoverable == true`).
  - `create`: Allowed by `isOwner(uid)` only with `status in ['DRAFT', 'PENDING_PAYMENT']`, `isDiscoverable == false`, `isVerified == false`, `paymentStatus == 'UNPAID'`, `matrimonyId == null`.
  - `update`: Owner may update profile content fields ONLY when not `SUSPENDED` and ONLY without modifying protected fields (`status` cannot be set to `APPROVED`/`PENDING_APPROVAL`, `isVerified`, `paymentStatus`, `matrimonyId`, `approvedAt`, `approvedBy`, `role`).
  - `delete`: Denied from client (deactivation/soft-delete only via Cloud Function or owner status toggle to `DEACTIVATED`).
- **`profilePrivate/{uid}`**:
  - `read`: Strictly `isOwner(uid)` or `isAdmin()`. **Zero public or peer read access.**
  - `write`: `isOwner(uid)` or `isAdmin()`.
- **`payments/{orderId}`**:
  - `read`: `isOwner(resource.data.uid)` or `isAdmin()`.
  - `write`: **Denied to all clients.** Only Cloud Functions (Admin SDK) can create or update payment records.
- **`contactRequests/{requestId}`**:
  - `read`: `senderUid == auth.uid` or `receiverUid == auth.uid` or `isAdmin()`.
  - `write`: Managed via Cloud Functions to enforce block-list checks, approved-profile checks, duplicate request prevention, and atomic notifications.
- **`admins/{uid}` & `auditLogs/{logId}` & `counters/{id}`**:
  - Client writes strictly denied. `auditLogs` readable only by `ADMIN`.

---

## 3. Storage Security Rules
- `profile-photos/{uid}/{fileName}`:
  - Upload (`write`): Only `request.auth.uid == uid`, file size <= 5 MB, `contentType.matches('image/(jpeg|png|webp)')`.
  - Read: Authenticated users (or signed URLs) for approved profiles; owner and admin always allowed.
- `horoscopes/{uid}/{fileName}`:
  - Upload (`write`): Only `request.auth.uid == uid`, file size <= 10 MB, `contentType.matches('application/pdf|image/(jpeg|png|webp)')`.
  - Read: Owner and Admin, or via Cloud Function authorized check if shared.
- `receipts/{uid}/{fileName}`:
  - Write: Cloud Functions ONLY.
  - Read: Owner and Admin ONLY.

---

## 4. Payment & Webhook Security
- **Server-Side Amount**: Registration fee (`₹100` = `10000` paise) is read on the server from `appSettings/billing`. Client never supplies payment amount.
- **HMAC Signature Verification**: `verifyRegistrationPayment` verifies `HMAC_SHA256(orderId + "|" + paymentId, RAZORPAY_KEY_SECRET)` using timing-safe comparison (`crypto.timingSafeEqual`).
- **Webhook Verification**: `razorpayWebhook` verifies `x-razorpay-signature` against raw request body using `RAZORPAY_WEBHOOK_SECRET` with `crypto.timingSafeEqual`.
- **Idempotency & Replay Prevention**: Firestore transactions check `paymentDoc.status === 'CAPTURED'` before activating `PENDING_APPROVAL` or assigning a Matrimony ID.

---

## 5. Contact Privacy & Anti-Scraping
- Mobile numbers, email addresses, exact family addresses, and WhatsApp links are **never** placed in `profiles` or returned in search queries.
- **`getAuthorizedContactDetails({ targetUid })` Cloud Function** validates:
  1. Caller is authenticated, `ACTIVE`, and `APPROVED`.
  2. Target is `ACTIVE` and `APPROVED`.
  3. Caller is not blocked by target and target is not blocked by caller.
  4. An `ACCEPTED` `contactRequests` document exists between caller and target.
  5. Target's `contactVisibility` is not `HIDDEN`.
  6. WhatsApp deep link is returned **only** if `allowWhatsAppOnAccept === true`.
  7. Blocking or account suspension immediately revokes pending/accepted contact requests (`status: 'CANCELLED'`).
- Rate limiting (`rateLimits/contactReq_{uid}`) & audit logging (`CONTACT_DETAILS_ACCESSED`) on sensitive contact reads/actions.

---

## 6. Secret Management
- Zero secrets in frontend code (`VITE_*` variables contain only public Firebase Web Config and public `VITE_RAZORPAY_KEY_ID`).
- `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and Firebase service credentials reside strictly in Firebase Secret Manager / server environment variables.

---

## 7. Horoscope Privacy & Configurable Porutham Integrity
- **Private Birth Data**: `birthDate`, `birthTime`, `birthPlace`, `horoscopeDocPath`, and `horoscopeDocUrl` live exclusively in `horoscopeDetails/{uid}` (direct client reads limited to owner and active admins) and are **never** returned by peer compatibility endpoints (`calculateHoroscopeCompatibility`, `getHoroscopeCompatibility`), search results, or notifications.
- **Consent Controls**: Members configure `horoscopeVisibility` (`MEMBERS` | `AUTHORIZED_ONLY` | `HIDDEN`) and `allowCompatibilityCheck`. `HIDDEN` blocks peer compatibility evaluation; `AUTHORIZED_ONLY` requires an `ACCEPTED` contact request.
- **Admin-Only Rules**: `appSettings/horoscopeRules` can only be updated by active admins (`updateHoroscopeRules`), records rule source/version per Porutham, increments `ruleSetVersion`, and writes immutable `HOROSCOPE_RULES_UPDATED` audit logs.
- **No Fabricated Rules**: Any Porutham without admin-approved verified rule tables evaluates strictly as `NOT_CONFIGURED`; missing/unmapped inputs evaluate as `INDETERMINATE`.
