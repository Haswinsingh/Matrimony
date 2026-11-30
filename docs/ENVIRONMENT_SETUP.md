# Environment Setup

## Prerequisites

- Node.js `v20+` (verified on `v26.8.1`)
- npm `v10+` (verified on `11.19.0`)
- Git

## Environment Variables

Copy `.env.example` into:
- `server/.env` (backend variables: `PORT`, `MONGODB_URI`, `JWT_*`, `CLOUDINARY_*`, `RAZORPAY_*`, `ALLOWED_ORIGINS`)
- `client/.env` (frontend variables: `VITE_API_BASE_URL`, `VITE_APP_NAME`)

### MongoDB Atlas Setup (`server/.env`)
1. Create a MongoDB Atlas cluster and database user with read/write access to the `tamil_matrimony` database.
2. Configure Network Access (IP Allowlist) in Atlas for your local development IP and Vercel deployment egress.
3. Set `MONGODB_URI` in `server/.env` using the SRV connection string format from Atlas.

### JWT, OTP & Super Admin Provisioning (`server/.env`)
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `OTP_SECRET`: Generate cryptographically random 64-character strings in production.
- `JWT_ISSUER` / `JWT_AUDIENCE`: Defaults to `tamil-matrimony-api` / `tamil-matrimony-client`.
- **One-Time `SUPER_ADMIN` Provisioning**: Run `npm --prefix server exec tsx src/scripts/provisionSuperAdmin.ts` with `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_MOBILE`, and `SUPER_ADMIN_PASSWORD` set in the environment.

### Razorpay Payment Configuration (`server/.env`)
- `RAZORPAY_KEY_ID` (use `rzp_test_*` for test mode)
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `RAZORPAY_LIVE_MODE=false` (keep `false` until ready for live production payments)

### Email (Resend) & SMS Configuration (`server/.env`)
- `RESEND_API_KEY` & `EMAIL_FROM` — For branded HTML email notifications.
- `SMS_PROVIDER` (`disabled` | `msg91` | `twilio`), `SMS_API_KEY`, `SMS_SENDER_ID` — For transactional/OTP SMS delivery.

Never commit `.env` files to version control.
