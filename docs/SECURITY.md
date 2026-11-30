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

## Upcoming Security Phases

- **Phase 2**: Separate `users`, `profiles`, and `privateProfiles` collections; explicit DTOs to prevent raw Mongoose document exposure.
- **Phase 3**: Argon2/bcrypt password hashing, short-lived JWT access tokens, HTTP-only Secure SameSite refresh cookies with hashed token rotation, CSRF protection, and account lockout.
- **Phase 10**: Razorpay signature and raw-body webhook verification with idempotency.
- **Phase 12**: Full OWASP Top 10 audit, NoSQL injection sanitization, IDOR tests, and file signature validation.
