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

Never commit `.env` files to version control.
