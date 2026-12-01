# Production Deployment & Connection Report — Tamil Matrimony

## 1. Deployed Application Endpoints

- **Frontend URL:** `https://matrimony-ten-amber.vercel.app`
- **Backend URL:** `https://matrimony-bxzo.vercel.app`
- **Production API Base URL:** `https://matrimony-bxzo.vercel.app/api/v1`
- **Health Endpoints:**
  - `GET https://matrimony-bxzo.vercel.app/health`
  - `GET https://matrimony-bxzo.vercel.app/api/v1/health`

---

## 2. Configuration & Code Changes Implemented

### Frontend (`client/`)
- **API Base URL Normalization ([client/src/services/api.ts](file:///d:/kavin/matrimony/client/src/services/api.ts)):**
  - Added `resolveApiBaseUrl()` so `VITE_API_BASE_URL` works whether configured with or without the `/api/v1` suffix (e.g. `https://matrimony-bxzo.vercel.app` resolves to `https://matrimony-bxzo.vercel.app/api/v1`).
  - Uses `https://matrimony-bxzo.vercel.app` automatically for `import.meta.env.PROD` builds and preserves `http://localhost:5000` for local development (`npm run dev`).
  - Kept `withCredentials: true` on both `api` and `silentRefresh()`.
- **Cross-Origin CSRF Support ([client/src/services/api.ts](file:///d:/kavin/matrimony/client/src/services/api.ts)):**
  - Because `matrimony-ten-amber.vercel.app` and `matrimony-bxzo.vercel.app` are distinct `*.vercel.app` origins, frontend JavaScript cannot read backend cookies via `document.cookie`.
  - Updated the response/refresh interceptors to capture `csrfToken` returned in JSON responses (`/auth/register`, `/auth/login`, `/auth/login/male`, `/auth/login/female`, `/auth/refresh`), retain it across page reloads in `sessionStorage` (`tm_csrf_token`), send it in `X-CSRF-Token`, and clear it on `/auth/logout*` or failed refresh. JWT access tokens remain strictly in memory (`accessTokenStore`) and refresh tokens remain `HttpOnly`.
- **Frontend Environment & Vercel SPA Routing:**
  - Created [client/.env](file:///d:/kavin/matrimony/client/.env) (`VITE_API_BASE_URL=http://localhost:5000/api/v1`) for local development.
  - Created [client/.env.production](file:///d:/kavin/matrimony/client/.env.production) (`VITE_API_BASE_URL=https://matrimony-bxzo.vercel.app`) for production builds.
  - Added [client/src/vite-env.d.ts](file:///d:/kavin/matrimony/client/src/vite-env.d.ts) env types and [client/vercel.json](file:///d:/kavin/matrimony/client/vercel.json) SPA rewrite (`/(.*) -> /index.html`) so deep links (`/login`, `/login/male`, `/login/female`, `/dashboard/male`, `/dashboard/female`, etc.) do not return `404`.

### Backend (`server/`)
- **Exact-Origin CORS & Env Alignment ([server/src/config/env.ts](file:///d:/kavin/matrimony/server/src/config/env.ts) & [server/src/app.ts](file:///d:/kavin/matrimony/server/src/app.ts)):**
  - Added support for `FRONTEND_URL` alongside `CLIENT_URL` and `ALLOWED_ORIGINS`, trimming whitespace and trailing slashes.
  - Rejects wildcard `*` entries when credentials are enabled (`credentials: true`) and returns `403` (`Origin not allowed by CORS`) for unauthorized origins instead of `500`.
  - In production / Vercel (`NODE_ENV=production` or `VERCEL=1`), unconfigured `localhost` origins are stripped and `https://matrimony-ten-amber.vercel.app` is allowed explicitly; local development retains `http://localhost:5173`.
- **Cross-Origin HttpOnly Cookies ([server/src/services/token.service.ts](file:///d:/kavin/matrimony/server/src/services/token.service.ts)):**
  - Configured `sameSite: 'none'` and `secure: true` for production / Vercel HTTPS contexts so browsers transmit `tm_refresh_token` across `matrimony-ten-amber.vercel.app` -> `matrimony-bxzo.vercel.app`, while preserving `sameSite: 'lax'` and `secure: false` in local HTTP development/tests.
- **Real Database Health Check & Vercel Serverless Compatibility ([server/src/routes/health.routes.ts](file:///d:/kavin/matrimony/server/src/routes/health.routes.ts), [server/src/app.ts](file:///d:/kavin/matrimony/server/src/app.ts), [server/api/index.ts](file:///d:/kavin/matrimony/server/api/index.ts), [server/vercel.json](file:///d:/kavin/matrimony/server/vercel.json)):**
  - Mounted `GET /health` in addition to `GET /api/v1/health`, performing `connectDatabase()` + `db.admin().ping()` when `MONGODB_URI` is present and returning `503` if connectivity fails.
  - Added serverless connection middleware in `app.ts` using `connectDatabase()` (`global.__mongooseCache` pooling) so cold starts on Vercel connect before executing route handlers.
  - Added `server/api/index.ts` and `server/vercel.json` routing `/(.*)` to `/api/index.ts`.
- **Local `server/.env` Cleanup:**
  - Removed duplicate lines that contained an empty `RESEND_API_KEY=` entry, preserved all existing credentials, added `FRONTEND_URL=https://matrimony-ten-amber.vercel.app`, and updated `ALLOWED_ORIGINS=http://localhost:5173,https://matrimony-ten-amber.vercel.app`. Updated [.env.example](file:///d:/kavin/matrimony/.env.example).

---

## 3. Complete Backend Route Prefixes

All API routes are served under `/api/v1` (plus root `/health`):

- `GET /health` & `/api/v1/health`
- `/api/v1/auth` (`/register`, `/login`, `/login/male`, `/login/female`, `/refresh`, `/logout`, `/logout-all`, `/verify-email`, `/verify-mobile`, `/resend-otp`, `/forgot-password`, `/reset-password`, `/change-password`, `/me`)
- `/api/v1/dashboard` (`/summary`, `/male`, `/female`)
- `/api/v1/registration` (`/start`, `/status`, `/save-progress`, `/submit`, `/upload-photo`, `/photo/:publicId`, `/reorder-photos`, `/upload-horoscope`)
- `/api/v1/profiles`, `/api/v1/preferences`, `/api/v1/horoscope`, `/api/v1/users`
- `/api/v1/search`, `/api/v1/matches`, `/api/v1/shortlists`, `/api/v1/interests`, `/api/v1/blocks`, `/api/v1/reports`
- `/api/v1/memberships`, `/api/v1/payments`, `/api/v1/notifications`, `/api/v1/notification-preferences`, `/api/v1/uploads`
- `/api/v1/admin` (`/ping`, `/overview`, `/approvals`, `/verification`, `/members`, `/reports`, `/payments`, `/logs`, `/administrators`)

---

## 4. Required Vercel Environment Variables

### Frontend Project (`https://matrimony-ten-amber.vercel.app`)
| Variable | Value | Notes |
|---|---|---|
| `VITE_API_BASE_URL` | `https://matrimony-bxzo.vercel.app` | Resolved to `/api/v1` by client |
| `VITE_APP_NAME` | `Tamil Matrimony` | Optional display title |

### Backend Project (`https://matrimony-bxzo.vercel.app`)
| Variable | Required Value / Format | Local `server/.env` Status |
|---|---|---|
| `NODE_ENV` | `production` | Currently `development` locally (must be `production` on Vercel) |
| `FRONTEND_URL` | `https://matrimony-ten-amber.vercel.app` | Configured |
| `CLIENT_URL` | `https://matrimony-ten-amber.vercel.app` | Set `http://localhost:5173` locally for dev |
| `ALLOWED_ORIGINS` | `https://matrimony-ten-amber.vercel.app` | Local has both localhost and Vercel |
| `MONGODB_URI` | Atlas SRV URI | Configured (secret preserved) |
| `JWT_ACCESS_SECRET` | 64+ char random secret | Commented out locally (`dev` fallback used in dev only) — **MUST be set on Vercel** |
| `JWT_REFRESH_SECRET` | 64+ char random secret | Commented out locally — **MUST be set on Vercel** |
| `OTP_SECRET` | 64+ char random secret | Commented out locally — **MUST be set on Vercel** |
| `COOKIE_DOMAIN` | Leave unset on `*.vercel.app` | Unset (required for host-scoped `SameSite=None` cookies) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary credentials | Configured (secrets preserved) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_LIVE_MODE` | Razorpay keys & mode | Blank locally — **required for checkout & webhooks** |
| `RESEND_API_KEY`, `EMAIL_FROM` | Resend API key & verified sender | `RESEND_API_KEY` set; `EMAIL_FROM` is `"Onboarding"` locally (needs valid email format e.g. `onboarding@resend.dev` or verified domain) |
| `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SENDER_ID` | `disabled` / `msg91` / `twilio` | `disabled` |

---

## 5. Verification Results (Run After Final Code Edits)

### TypeScript, Production Build & Bundle Verification
- **Frontend (`client/`):**
  - `npx tsc -b --noEmit`: **Passed** (exit code `0`)
  - `npm run build` (`tsc -b && vite build`): **Passed** (`dist/assets/index-XzRGmoZW.js`, 2180 modules)
  - Bundle URL inspection (`client/dist/assets/*.js`): Verified `matrimony-bxzo.vercel.app` is present and `localhost:5000` is absent.
- **Backend (`server/`):**
  - `npm run typecheck` (`tsc --noEmit`): **Passed** (exit code `0`)
  - `npm run build` (`tsc -p tsconfig.json`): **Passed** (exit code `0`)

### Automated Test Suites (Vitest)
- **Frontend (`client/` — `npm test`):** **11 / 11 test files passed, 18 / 18 tests passed** (`apiConfig`, `App`, `publicPages`, `auth` incl. Male/Female portal isolation, `registration`, `dashboard`, `discovery`, `horoscope`, `payments`, `notifications`, `admin`).
- **Backend (`server/` — `npm test` with `MongoMemoryServer` 7.0.24):** **10 / 10 test files passed, 41 / 41 tests passed**:
  - `health.test.ts` (5): `/health`, `/api/v1/health`, exact-origin CORS vs unauthorized origin `403`, `404` handler, Helmet headers
  - `database.test.ts` (7): Mongo connection pooling, missing URI handling, duplicate email/mobile rejection, Matrimony ID generation, schema & DTO separation
  - `auth.test.ts` (9): Registration, login, JWT guards, refresh token rotation/reuse detection, email/mobile OTP verification, password reset & logout, RBAC & `SUPER_ADMIN` provisioning, **Male/Female portal login (`403` on mismatch) and dashboard isolation**
  - `registration.test.ts` (3): Auth guard, multi-step progress/age calculation, photo buffer validation & IDOR upload/delete protection
  - `dashboard.test.ts` (3), `discovery.test.ts` (4), `horoscope.test.ts` (3), `admin.test.ts` (2), `payments.test.ts` (2), `notifications.test.ts` (3)

### Endpoint & MongoDB Atlas Connectivity Probes (Compiled Local Server -> Real MongoDB Atlas)
Started `node dist/server.js` against real `MONGODB_URI` in `server/.env`:
- Startup log confirmed: `Connected to MongoDB Atlas`
- `GET /health` (`Origin: https://matrimony-ten-amber.vercel.app`): `200 OK`, `database: "connected"`, `databasePing: "ok"`, `Access-Control-Allow-Origin: https://matrimony-ten-amber.vercel.app`, `Access-Control-Allow-Credentials: true`
- `GET /api/v1/health` (`Origin: https://matrimony-ten-amber.vercel.app`): `200 OK`, `database: "connected"`, `databasePing: "ok"`
- `OPTIONS /api/v1/auth/login/male` (`Origin: https://matrimony-ten-amber.vercel.app`): `204 No Content`, exact-origin CORS headers
- `GET /health` (`Origin: https://unauthorized-test.example.com`): `403 Forbidden`, `{"success":false,"message":"Origin not allowed by CORS"}`
- `GET /api/v1/memberships/plans`: `200 OK`, returned 4 plans from MongoDB Atlas (`FREE`, `BASIC`, `PREMIUM`, `PREMIUM_PLUS`)
- `GET /api/v1/search` (unauthenticated): `401 Unauthorized`
- `GET /api/v1/admin/overview` (unauthenticated): `401 Unauthorized`
- `POST /api/v1/auth/login/male` (unknown email against Atlas): `401 Invalid credentials`

### Pre-Redeploy Live Vercel Snapshot (Before Pushing Local Updates)
- `GET https://matrimony-bxzo.vercel.app/api/v1/health`: returned `200` from the **previous** deployment with `"environment":"development"` and `"database":"disconnected"`.
- `GET https://matrimony-bxzo.vercel.app/health`: returned `404` on the **previous** deployment.
- `OPTIONS https://matrimony-bxzo.vercel.app/api/v1/auth/login` (`Origin: https://matrimony-ten-amber.vercel.app`): returned `500` (`Origin not allowed by CORS`) on the **previous** deployment.
- `GET https://matrimony-bxzo.vercel.app/api/v1/memberships/plans`: timed out after 10s because DB was disconnected in the **previous** serverless deployment.
- `https://matrimony-ten-amber.vercel.app/`: still serving old bundle `/assets/index-CbUvN9N7.js` (`Has matrimony-bxzo: False`), and `GET /login` returned `404` due to missing `vercel.json` rewrite prior to this update.

---

## 6. Remaining Deployment Issues & Action Checklist

1. **Redeploy Both Vercel Projects:** Changes were made locally in the repository and verified cleanly, but **neither Vercel deployment has been redeployed yet** (no `vercel` CLI or Git push was executed). Commit/push or redeploy both `client/` and `server/` to Vercel.
2. **Set Missing Production Secrets on Backend Vercel Project:** Ensure `NODE_ENV=production`, `FRONTEND_URL=https://matrimony-ten-amber.vercel.app`, `MONGODB_URI`, 64-char `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `OTP_SECRET` are configured in Vercel Environment Variables before setting `NODE_ENV=production` (`env.ts` enforces minimum 32-char secrets in production).
3. **MongoDB Atlas Network Access:** Ensure MongoDB Atlas Network Access permits Vercel's serverless outbound IPs (or `0.0.0.0/0` with strong DB credentials) so `https://matrimony-bxzo.vercel.app/health` reports `database: "connected"` after redeploy.
4. **Resend Email Sender (`EMAIL_FROM`):** Replace `"Onboarding"` with a valid verified sender email (e.g., `Tamil Matrimony <onboarding@resend.dev>` for Resend testing or a verified custom domain) for live OTP/verification emails.
5. **Razorpay Live/Test Keys:** Populate `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in Vercel backend env vars to enable live/test Razorpay order creation and webhook verification (currently empty in `server/.env`).
