# MongoDB Architecture

The Express backend is the only application layer allowed to access MongoDB. Website and Android clients authenticate with Firebase ID tokens and call the Express REST API.

## Primary database

MongoDB Atlas uses Mongoose models for application data. Firebase Authentication, Storage, and Cloud Messaging remain initially retained. Razorpay secrets remain server-only.

## Security

- Firebase ID tokens are verified with Firebase Admin SDK.
- MongoDB users are resolved by Firebase UID.
- Account status and active admin records are checked in MongoDB.
- Client-supplied UIDs, roles, Matrimony IDs, and payment outcomes are not trusted.
- PII remains in dedicated private models and contact reveal behavior must remain server-mediated.
- Payment success requires server-side Razorpay signature or webhook verification.

## Health

`GET /api/health` performs an actual MongoDB `ping` and returns HTTP 503 when the database is unavailable.
