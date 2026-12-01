# Production API Connection Report — Tamil Matrimony

## 1. Root Cause Analysis

1. **Stale Frontend Deployment / Service Worker Cache (`ERR_CONNECTION_REFUSED` to `localhost:5000`):**
   - Initially, `client/src/services/api.ts` fell back to `'http://localhost:5000/api/v1'` whenever `import.meta.env.VITE_API_BASE_URL` was absent (including `.env*` files ignored by `.gitignore` when building on Vercel without Dashboard env vars).
   - `VitePWA` (`client/vite.config.ts`) also generated a precaching service worker (`sw.js`) without `skipWaiting: true`, `clientsClaim: true`, and `cleanupOutdatedCaches: true`, allowing returning browser tabs on `https://matrimony-ten-amber.vercel.app` to keep serving cached JS assets even after a new Vercel deployment rolled out.
   - Additionally, `resolveApiBaseUrl(rawUrl)` previously used `??`, which failed to fall back if `VITE_API_BASE_URL` was defined as `""` (empty string) and did not guard against accidental `localhost` env values when running in a hosted browser (`window.location.hostname !== 'localhost'`).
2. **Backend API Prefix & Cross-Origin Cookie/CSRF Alignment (Inspected First):**
   - Backend routes in `server/src/app.ts` are mounted at `/api/${env.API_VERSION}` -> **`/api/v1`** (plus root `GET /health`). All frontend requests call relative paths such as `/auth/refresh`, `/auth/login/male`, `/auth/login/female`, `/auth/register`, `/auth/logout`, `/auth/verify-email`, `/auth/forgot-password`, and `/auth/reset-password` against `api.defaults.baseURL`.
   - Across `matrimony-ten-amber.vercel.app` and `matrimony-bxzo.vercel.app` (`*.vercel.app` cross-site origins), `tm_refresh_token` requires `SameSite=None; Secure` (now active on Vercel/production in `server/src/services/token.service.ts`), and the frontend captures the JSON `csrfToken` in `client/src/services/api.ts` (`sessionStorage` + in-memory + cookie fallback) since `document.cookie` cannot read cross-origin cookies.

---

## 2. Files Modified & Verified

- [client/src/services/api.ts](file:///d:/kavin/matrimony/client/src/services/api.ts):
  - Hardened `resolveApiBaseUrl()` to preserve `http://localhost:5000/api/v1` in local development (`import.meta.env.PROD === false`), normalize `VITE_API_BASE_URL` cleanly with `/api/v1` appended once, treat empty/whitespace env values as unset, and ignore accidental `localhost`/`127.0.0.1` URLs when executing on a hosted domain (`https://matrimony-ten-amber.vercel.app`).
  - Kept the single shared `api` Axios client (`withCredentials: true`), JWT access token in memory (`accessTokenStore`), and cross-origin CSRF header injection (`X-CSRF-Token`) across `/auth/login*`, `/auth/register`, `/auth/refresh`, and `/auth/logout*`.
- [client/vite.config.ts](file:///d:/kavin/matrimony/client/vite.config.ts):
  - Configured `VitePWA` `workbox` options (`skipWaiting: true`, `clientsClaim: true`, `cleanupOutdatedCaches: true`) so clients evict stale precached bundles promptly after redeploys.
- [client/src/tests/apiConfig.test.ts](file:///d:/kavin/matrimony/client/src/tests/apiConfig.test.ts):
  - Verified URL normalization for `https://matrimony-bxzo.vercel.app`, trailing slashes, existing `/api/v1` suffix, `localhost:5000`, and empty/whitespace fallbacks.
- [client/.env](file:///d:/kavin/matrimony/client/.env) & [client/.env.production](file:///d:/kavin/matrimony/client/.env.production):
  - `client/.env`: `VITE_API_BASE_URL=http://localhost:5000/api/v1` (local development preserved).
  - `client/.env.production`: `VITE_API_BASE_URL=https://matrimony-bxzo.vercel.app` (no secrets exposed in frontend env files).
- [client/vercel.json](file:///d:/kavin/matrimony/client/vercel.json): SPA rewrite `/(.*) -> /index.html`.
- [server/src/config/env.ts](file:///d:/kavin/matrimony/server/src/config/env.ts), [server/src/app.ts](file:///d:/kavin/matrimony/server/src/app.ts), [server/src/services/token.service.ts](file:///d:/kavin/matrimony/server/src/services/token.service.ts), [server/src/routes/health.routes.ts](file:///d:/kavin/matrimony/server/src/routes/health.routes.ts), [server/api/index.ts](file:///d:/kavin/matrimony/server/api/index.ts), [server/vercel.json](file:///d:/kavin/matrimony/server/vercel.json): Exact-origin CORS (`https://matrimony-ten-amber.vercel.app`), serverless MongoDB connection pooling, `GET /health` + `GET /api/v1/health` DB ping, and `SameSite=None; Secure` cookies on HTTPS/Vercel.

---

## 3. Correct Production API URL & Route Mounts

- **Frontend Origin:** `https://matrimony-ten-amber.vercel.app`
- **Backend Origin:** `https://matrimony-bxzo.vercel.app`
- **Configured `VITE_API_BASE_URL`:** `https://matrimony-bxzo.vercel.app`
- **Resolved Production Axios `baseURL`:** `https://matrimony-bxzo.vercel.app/api/v1`
- **Verified Auth & API Endpoints (all under `/api/v1`):**
  - `POST /api/v1/auth/register`
  - `POST /api/v1/auth/login`, `POST /api/v1/auth/login/male`, `POST /api/v1/auth/login/female`
  - `POST /api/v1/auth/refresh` (with `tm_refresh_token` HttpOnly cookie + `verifyCsrf`)
  - `POST /api/v1/auth/logout`, `POST /api/v1/auth/logout-all`
  - `POST /api/v1/auth/verify-email`, `POST /api/v1/auth/verify-mobile`, `POST /api/v1/auth/resend-otp`
  - `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`, `POST /api/v1/auth/change-password`
  - `GET /api/v1/auth/me`

---

## 4. CORS & Authentication Endpoint Verification (Live + Automated)

### Live Deployed Backend Probes (`https://matrimony-bxzo.vercel.app` with `Origin: https://matrimony-ten-amber.vercel.app`)
- `GET /health` -> `200 OK`: `{"success":true,"data":{"status":"ok","service":"tamil-matrimony-api","environment":"development","version":"v1","database":"connected","databasePing":"ok"}}`
- `GET /api/v1/health` -> `200 OK`: `database: "connected"`, `databasePing: "ok"`
- `OPTIONS /api/v1/auth/login/male` -> `204 No Content`, `Access-Control-Allow-Origin: https://matrimony-ten-amber.vercel.app`, `Access-Control-Allow-Credentials: true`, `Access-Control-Allow-Headers: Content-Type,Authorization,X-CSRF-Token`
- `POST /api/v1/auth/login/male` (unknown user probe) -> `401 Unauthorized` (`{"success":false,"message":"Invalid credentials"}`) with exact CORS headers
- `POST /api/v1/auth/login/female` (unknown user probe) -> `401 Unauthorized` (`{"success":false,"message":"Invalid credentials"}`) with exact CORS headers
- `GET /api/v1/auth/me` (unauthenticated) -> `401 Unauthorized` (`{"success":false,"message":"Authentication required"}`) with exact CORS headers
- `POST /api/v1/auth/refresh` (without CSRF cookie/header) -> `403 Forbidden` (`{"success":false,"message":"Invalid CSRF token"}`) with exact CORS headers
- `GET /api/v1/memberships/plans` -> `200 OK`, returned 4 plans from live MongoDB Atlas

### Automated Build & Test Verification (After Final Edits)
- **Frontend Production Build (`client/`):**
  - `npx tsc -b --noEmit` & `npm run build` (`vite build`): **Passed** (`dist/assets/index-3F0WDYDY.js`, `sw.js` with updated Workbox cache activation).
  - Production bundle scan (`client/dist/assets/*.js`): Verified `matrimony-bxzo.vercel.app` is present and `localhost:5000` is absent.
- **Frontend Tests (`client/` — `npm test`):** **11 / 11 test files passed (19 / 19 tests passed)**.
- **Backend TypeScript & Tests (`server/`):**
  - `npm run typecheck` (`tsc --noEmit`) & `npm run build` (`tsc -p tsconfig.json`): **Passed**.
  - `npm test` (`vitest run` with `MongoMemoryServer` 7.0.24): **10 / 10 test files passed (41 / 41 tests passed)** covering auth registration, login, Male/Female portal isolation, OTP verification, forgot/reset password, refresh-token rotation/reuse revocation, logout, search, uploads, Razorpay, and admin RBAC.

---

## 5. Remaining Manual Vercel & Service Configuration Required

1. **Redeploy Frontend with Latest Workbox + Hosted-URL Guard:** Push/redeploy `client/` so `client/vite.config.ts` (`skipWaiting`, `clientsClaim`, `cleanupOutdatedCaches`) and the hardened `client/src/services/api.ts` replace older cached Service Worker bundles (`index-3F0WDYDY.js` vs currently live `index-XzRGmoZW.js`). If a user's browser still has the prior Service Worker active on `https://matrimony-ten-amber.vercel.app`, perform one hard refresh or unregister the old Service Worker in DevTools (`Application -> Service Workers`).
2. **Vercel Frontend Project Environment Variables (`https://matrimony-ten-amber.vercel.app`):**
   - Set `VITE_API_BASE_URL=https://matrimony-bxzo.vercel.app` (never put DB URIs, JWT secrets, Resend keys, or Razorpay secrets in `VITE_*` variables).
3. **Vercel Backend Project Environment Variables (`https://matrimony-bxzo.vercel.app`):**
   - Live `/health` currently shows `"environment": "development"`. Set **`NODE_ENV=production`**, **`FRONTEND_URL=https://matrimony-ten-amber.vercel.app`**, **`CLIENT_URL=https://matrimony-ten-amber.vercel.app`**, and **`ALLOWED_ORIGINS=https://matrimony-ten-amber.vercel.app`**.
   - Set strong 64-character random production secrets for **`JWT_ACCESS_SECRET`**, **`JWT_REFRESH_SECRET`**, and **`OTP_SECRET`** before enabling `NODE_ENV=production` (`server/src/config/env.ts` requires >= 32 characters in production).
   - Leave `COOKIE_DOMAIN` unset so `SameSite=None; Secure` cookies bind cleanly to `matrimony-bxzo.vercel.app`.
   - Set valid **`EMAIL_FROM`** (e.g., `Tamil Matrimony <onboarding@resend.dev>` or a verified domain) and **`RAZORPAY_KEY_ID`** / **`RAZORPAY_KEY_SECRET`** / **`RAZORPAY_WEBHOOK_SECRET`** if enabling email OTP delivery and Razorpay payments in production.
