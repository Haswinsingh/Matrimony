# Frontend Workspace

Phase 2 will initialize the Vite + React + TypeScript + Tailwind CSS application here with the following structure:

```
frontend/
├── public/
│   ├── icons/
│   ├── offline.html
│   └── manifest.webmanifest
└── src/
    ├── app/              # Router, providers, protected route guards
    ├── assets/           # Cultural motifs, logos, Tamil ornaments
    ├── components/       # Reusable UI primitives, layout, cards, charts
    ├── features/
    │   ├── auth/         # Phone OTP, Email login, Password reset, Admin login
    │   ├── registration/ # 8-step wizard + Zod schemas + draft persistence
    │   ├── profiles/     # Profile view, edit, shortlist, recently viewed
    │   ├── search/       # Bride Search, Groom Search, filters, pagination
    │   ├── horoscope/    # Rasi/Navamsam 12-house charts & Porutham matcher
    │   ├── matching/     # Partner recommendation engine UI
    │   ├── privacy/      # Contact requests, block, report, WhatsApp consent
    │   ├── payments/     # Razorpay checkout & receipt view
    │   └── admin/        # Admin dashboard, approvals, payments, complaints, settings
    ├── i18n/             # Tamil (ta) & English (en) translation dictionaries
    ├── lib/              # Firebase SDK setup, FCM, helpers
    └── pages/            # Public, Member, and Admin route pages
```
