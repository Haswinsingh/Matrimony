# Cloud Functions to MongoDB Migration Plan

## Functions to retain temporarily

- Firebase Authentication remains the identity provider.
- Firebase Storage remains the media store.
- Firebase Cloud Messaging remains the push delivery transport.
- Razorpay webhook delivery may remain externally delivered to the Express webhook endpoint.

## Database-related functions that migrate to Express

| Existing responsibility | MongoDB backend surface |
|---|---|
| Authentication provisioning | `/api/auth/*` |
| Profile CRUD | `/api/profiles/*` |
| Search and matching | `/api/search`, `/api/matches` |
| Shortlists | `/api/shortlists` |
| Contact requests | `/api/contact-requests/*` |
| Messaging | `/api/conversations/*`, `/api/messages/*` |
| Events | `/api/events/*` |
| Matrimony payments | `/api/payments/matrimony/*` |
| Event payments | `/api/payments/events/*` |
| Razorpay webhooks | `/api/payments/webhook` |
| Notifications | `/api/notifications/*` |
| Admin operations | `/api/admin/*` |
| Audit and security logs | MongoDB audit log model and admin route audit writes |

## Cutover requirements

No Cloud Function should remain as the source of truth for application data after cutover. Firebase Functions may remain for authentication, Storage, FCM, or non-database triggers only. Direct Firestore reads or writes must be removed from website and Android clients before the cutover.
