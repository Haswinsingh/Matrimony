# Security Architecture

## Mandatory Controls

1. **HTTP Security Headers**: Configured via `helmet` with `x-powered-by` disabled.
2. **CORS Allowlist**: Only explicitly configured origins in `ALLOWED_ORIGINS` are permitted with `credentials: true`.
3. **Rate Limiting**: Global API rate limiting via `express-rate-limit`; stricter per-endpoint limits for auth, OTP, and payment routes (Phase 3+).
4. **Payload Limits**: Request bodies are capped at `1mb` to mitigate denial-of-service payloads.
5. **Input Validation**: All environment variables and incoming requests are validated using `zod` schemas.
6. **Zero Secret Leakage**: `.env` files are excluded via `.gitignore`; production error responses never expose stack traces.

## Implemented Database Security (Phase 2)

- **Environment-Only Credentials**: `MONGODB_URI` is read solely from `server/.env` and never hardcoded or logged.
- **Public/Private Separation**: Sensitive contact information, residential addresses, and verification metadata are isolated in `privateProfiles` rather than `profiles`.
- **Field-Level Projection & DTOs**: `passwordHash`, `refreshTokenHashes`, `failedLoginAttempts`, `lockUntil`, `passwordChangedAt`, and `adminNotes` use `select: false`. Explicit DTO mappers (`toSafeUserDTO`, `toPublicProfileDTO`, `toAuthorizedPrivateProfileDTO` in `server/src/utils/dto.ts`) ensure raw Mongoose documents are never exposed to the client.
- **Unique & Atomic Constraints**: Unique indexes on `email`, `mobile`, and `matrimonyId` prevent duplicate accounts; `MatrimonyCounter` uses atomic `$inc` to prevent ID collisions under concurrency.

## Implemented Authentication & Authorization Security (Phase 3)

- **Password Hashing**: `bcryptjs` (cost 12 in production/dev) with strong password policy (8+ chars, upper, lower, digit, special char).
- **Brute-Force & Account Enumeration Protection**: Constant-time dummy hash check when an account is not found; generic `"Invalid credentials"` responses; 15-minute account lockout after 5 failed login attempts; per-endpoint rate limiting (`loginLimiter`, `registerLimiter`, `otpLimiter`).
- **JWT & Refresh Token Rotation**: Short-lived `HS256` access tokens validated against `issuer`, `audience`, `exp`, and `passwordChangedAt`. Opaque refresh tokens stored as SHA-256 hashes in MongoDB within a `familyId` inside `httpOnly`, `SameSite=Lax`, `Secure` (production) cookies. Replaying a rotated refresh token triggers automatic revocation of the entire token family.
- **CSRF Protection**: Double-submit `tm_csrf_token` cookie + `X-CSRF-Token` header verification on cookie-authenticated state-changing endpoints (`/refresh`, `/logout`, `/logout-all`).
- **OTP Security**: Cryptographically random 6-digit OTPs stored as HMAC-SHA256 hashes (`OTP_SECRET`) with 10-minute expiry, 5-attempt lockout, and single-use consumption. OTPs are never returned in API responses or production logs.
- **RBAC & SUPER_ADMIN Provisioning**: `USER`, `ADMIN`, `SUPER_ADMIN` roles verified on the backend via `authenticate` and `requireRoles`. Public registration hardcodes `USER` role. `SUPER_ADMIN` is provisioned via a one-time server-side script (`server/src/scripts/provisionSuperAdmin.ts`) that locks after first use.

## Implemented Registration & Upload Security (Phase 5)

- **Strict Ownership (IDOR Prevention)**: All `/api/v1/registration/*` endpoints derive the target user exclusively from `req.user.id` and verify photo ownership before deletion or reordering.
- **Mass-Assignment Prevention**: Step schemas use Zod `discriminatedUnion` and explicit field assignment; `role`, `approvalStatus`, `membershipTier`, and `isVerified` cannot be modified via registration APIs.
- **File Signature & Upload Hardening**: Uploaded images and horoscope documents are held in `multer.memoryStorage()` (5 MB limit, 1 file per request) and validated against actual file magic bytes (`JPEG`, `PNG`, `WEBP`, `PDF`) before being streamed to Cloudinary.

## Implemented Discovery & Interaction Security (Phase 7)

- **Approval & Discovery Filtering**: Search and recommendations only return `APPROVED`, non-deleted, discoverable profiles and always exclude the authenticated viewer and any mutually blocked users.
- **ReDoS & Query Complexity Protection**: Regex search inputs are escaped (`escapeRegex`) and pagination is capped at `limit <= 24`. Dedicated `searchLimiter` and `interactionLimiter` rate limits protect discovery endpoints.
- **Contact & Horoscope Authorization**: Private contact details (`PrivateProfile`) are only returned when an `ACCEPTED` interest exists between the two members and `contactVisibility !== 'HIDDEN'`.
- **Interest Ownership & Block Enforcement**: Only the sender can withdraw an interest, only the receiver can accept/reject it, and blocked members cannot view profiles or send interests.
- **Horoscope Privacy & Non-Fabrication (Phase 8)**: Horoscope compatibility endpoints enforce `isPublic || showHoroscopeToAll || mutualAcceptedInterest`, hide private `birthTime`/`birthDate` from third parties, and return `UNAVAILABLE` if required Rasi/Nakshatra data is missing rather than inventing astrological scores.
- **Admin RBAC & Immutable Audit Trail (Phase 9)**: All `/api/v1/admin/*` endpoints require `ADMIN` or `SUPER_ADMIN` roles verified on the backend; `/api/v1/admin/administrators` requires `SUPER_ADMIN`. `AdminLog` blocks updates/deletions via Mongoose pre-hooks, and every approval, rejection, suspension, verification, report resolution, and admin change is logged with `previousState`, `newState`, and `reason`.
- **Payment & Webhook Security (Phase 10)**: Razorpay secrets remain strictly on the backend; live mode (`rzp_live_*`) is blocked unless `RAZORPAY_LIVE_MODE=true`. Order amounts are derived server-side from `MembershipPlan`. `/payments/verify` enforces order ownership (`payment.userId === req.user.id`) and `timingSafeEqual` HMAC-SHA256 verification. `/payments/webhook` verifies `x-razorpay-signature` against `req.rawBody` and deduplicates events via `PaymentWebhookEvent.eventId`. Payment records block deletion via Mongoose pre-hooks and never store card/CVV data.
- **Notifications & Private File Security (Phase 11)**: Email/SMS failures are isolated and retried without failing payments. Mandatory security alerts cannot be opted out. Uploaded files undergo magic-byte signature validation, MIME & 5 MB size checks, server-generated Cloudinary folder paths (preventing path traversal), and short-lived signed URLs for private horoscope/verification assets.

## Upcoming Security Phases

- **Phase 2**: Separate `users`, `profiles`, and `privateProfiles` collections; explicit DTOs to prevent raw Mongoose document exposure.
- **Phase 3**: Argon2/bcrypt password hashing, short-lived JWT access tokens, HTTP-only Secure SameSite refresh cookies with hashed token rotation, CSRF protection, and account lockout.
- **Phase 10**: Razorpay signature and raw-body webhook verification with idempotency.
- **Phase 12**: Full OWASP Top 10 audit, NoSQL injection sanitization, IDOR tests, and file signature validation.
