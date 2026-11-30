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
