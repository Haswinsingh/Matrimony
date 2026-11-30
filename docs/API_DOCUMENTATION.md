# API Documentation

Base URL: `/api/v1`

## Health & Admin

### `GET /api/v1/health`
Returns service health and database connection status.

### `GET /api/v1/admin/ping`
Requires `Authorization: Bearer <accessToken>` with `ADMIN` or `SUPER_ADMIN` role.

---

## Authentication (`/api/v1/auth`)

### `POST /api/v1/auth/register`
Registers a new `USER` account, generates an atomic `TMYYYYNNNNN` Matrimony ID, dispatches email & mobile OTPs, and sets `tm_refresh_token` (HttpOnly) + `tm_csrf_token` cookies.
- **Body**: `{ fullName, email, mobile, password, gender: "MALE" | "FEMALE" }`

### `POST /api/v1/auth/login`
Authenticates via email or mobile + password. Locks account for 15 minutes after 5 failed attempts.
- **Body**: `{ identifier, password }`

### `POST /api/v1/auth/refresh`
Requires `tm_refresh_token` cookie and `X-CSRF-Token` header matching `tm_csrf_token`. Rotates refresh token and detects token reuse.

### `POST /api/v1/auth/logout`
Requires `X-CSRF-Token` header. Revokes current refresh token and clears cookies.

### `POST /api/v1/auth/logout-all`
Requires Bearer access token + `X-CSRF-Token` header. Revokes all refresh token families for the user.

### `POST /api/v1/auth/verify-email` | `POST /api/v1/auth/verify-mobile`
Requires Bearer access token. Body: `{ otp }`.

### `POST /api/v1/auth/resend-otp`
Requires Bearer access token. Body: `{ purpose: "EMAIL_VERIFY" | "MOBILE_VERIFY" }`.

### `POST /api/v1/auth/forgot-password`
Body: `{ identifier, channel: "EMAIL" | "MOBILE" }`. Always returns a generic success message to prevent account enumeration.

### `POST /api/v1/auth/reset-password`
Body: `{ identifier, otp, newPassword }`. Resets password and revokes all active sessions.

### `POST /api/v1/auth/change-password`
Requires Bearer access token. Body: `{ currentPassword, newPassword }`. Revokes all active sessions.

### `GET /api/v1/auth/me`
Requires Bearer access token. Returns `SafeUserDTO`.

---

## Registration Wizard (`/api/v1/registration`)

All registration endpoints require `Authorization: Bearer <accessToken>` and operate strictly on the authenticated user (`req.user.id`).

- `POST /api/v1/registration/start` — Initializes or resumes draft `Profile` and `PartnerPreferences`.
- `GET /api/v1/registration/status` — Returns `RegistrationStatusDTO` with saved sections and `profileCompletion`.
- `PATCH /api/v1/registration/save-progress` — Saves Step 2–6 data with strict Zod validation and mass-assignment protection.
- `POST /api/v1/registration/upload-photo` — Uploads JPEG/PNG/WEBP photo (max 5 MB, magic-byte verified) to Cloudinary.
- `DELETE /api/v1/registration/photo/:publicId` — Deletes an owned photo from Cloudinary and `Profile`.
- `PATCH /api/v1/registration/reorder-photos` — Reorders photos and promotes index `0` as primary.
- `POST /api/v1/registration/upload-horoscope` — Uploads optional horoscope document (PDF/JPEG/PNG/WEBP).
- `POST /api/v1/registration/submit` — Validates required sections + `acceptTerms: true` and submits profile (`PENDING` admin approval).

---

## Member Dashboard & Profile Management (`/api/v1`)

All dashboard endpoints require `Authorization: Bearer <accessToken>` and enforce strict ownership (`req.user.id`).

- `GET /api/v1/profiles/me` — Returns `MyProfileDTO` for the authenticated member.
- `PATCH /api/v1/profiles/me` — Updates editable personal, education/career, family, and `aboutMe` fields (rejects unknown/admin fields via `.strict()`).
- `GET /api/v1/preferences/me` & `PATCH /api/v1/preferences/me` — Fetches and updates `PartnerPreferences`.
- `GET /api/v1/horoscope/me` & `PATCH /api/v1/horoscope/me` — Fetches and updates `HoroscopeDetails`.
- `GET /api/v1/users/me/settings` & `PATCH /api/v1/users/me/settings` — Fetches and updates privacy controls and active session count.
- `POST /api/v1/users/me/deactivate` — Marks deactivation request, hides profile, revokes all refresh sessions, and logs to `AdminLog`.

---

## Partner Search, Matching & Interactions (`/api/v1`)

All discovery and interaction endpoints require authentication (`Authorization: Bearer <accessToken>`).

- `GET /api/v1/search` — Advanced multi-filter partner search with sorting (`newest`, `age_asc`, `age_desc`, `income_desc`) and pagination (`limit <= 24`). Excludes self, blocked, unapproved, and hidden profiles.
- `GET /api/v1/matches` — Weighted preference-alignment recommendations (`matchPercentage`, `matchedCriteria`, `differingCriteria`).
- `GET /api/v1/profiles/:id` — Detailed profile view enforcing visibility settings, block checks, and mutual-acceptance contact authorization.
- `GET /api/v1/shortlists`, `POST /api/v1/shortlists`, `DELETE /api/v1/shortlists/:targetUserId` — Shortlist management with duplicate prevention.
- `GET /api/v1/interests/sent`, `GET /api/v1/interests/received`, `POST /api/v1/interests`, `PATCH /api/v1/interests/:id/withdraw`, `PATCH /api/v1/interests/:id/respond` — Full interest lifecycle with notifications.
- `GET /api/v1/blocks`, `POST /api/v1/blocks`, `DELETE /api/v1/blocks/:targetUserId` — Block/unblock members (auto-withdraws pending interests).
- `POST /api/v1/reports` — Submit a profile report for admin review.
