# Cloud Functions Workspace

Phase 3 will initialize Firebase Cloud Functions v2 (TypeScript) here:

```
functions/
└── src/
    ├── auth/         # Role initialization & admin provisioning
    ├── profiles/     # Atomic Matrimony ID generation & lifecycle transitions
    ├── payments/     # Razorpay order creation, signature verification, webhook handler
    ├── privacy/      # Contact requests & gated contact/WhatsApp reveal
    ├── matching/     # Configurable Porutham & partner recommendation helpers
    ├── admin/        # Approval/rejection, suspension, stats, settings & audit logs
    └── notifications/# FCM push + in-app notification dispatchers
```
