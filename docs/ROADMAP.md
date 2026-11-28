# Development Roadmap (4 Phases)

## Phase 1: Architecture & Project Foundation (Current)
- Complete requirements analysis & system architecture (`docs/ARCHITECTURE.md`)
- Firestore schema, PII isolation strategy, and composite indexes (`docs/FIRESTORE_SCHEMA.md`, `firebase/firestore.indexes.json`)
- Security architecture, RBAC, and payment/privacy controls (`docs/SECURITY.md`)
- Backup & recovery plan (`docs/BACKUP_AND_RECOVERY.md`)
- Project directory skeleton, `.env.example`, shared TypeScript domain types (`shared/types/domain.ts`), and foundational Firebase config & rules files.

## Phase 2: Design System, Public Website & Auth/Registration Foundation
- Initialize Vite + React + TypeScript + Tailwind CSS project in `frontend/`.
- Implement Deep Maroon (`#7B1835`), Traditional Gold (`#D4AF37`), Warm White (`#FFFDF8`), Dark Charcoal (`#292524`) design system with Tamil Unicode fonts (`Noto Sans Tamil`, `Noto Serif Tamil`) and optional dark mode.
- Build full bilingual (`en` / `ta`) i18n dictionary and navbar language switcher.
- Build public pages: Home, About Us, How It Works, Membership, Privacy Policy, Terms & Conditions, Contact Us.
- Implement Auth UI & Firebase Auth integration: Mobile OTP verification, Email/Password login, Password reset, Logout, Role-aware Protected Routes, Separate Admin Login.
- Build the complete 8-step Matrimony Registration Wizard (React Hook Form + Zod + draft save & resume + South Indian 12-house Rasi & Navamsam chart editor + photo preview/validation).

## Phase 3: Firebase Backend, Razorpay Payments, Search, Matching, Privacy & Admin Dashboard
- Initialize Firebase Cloud Functions (`functions/`) in TypeScript.
- Implement full Firestore & Storage Security Rules and validate against Firebase Emulator Suite.
- Implement Razorpay server-side Order creation, signature verification, webhook verification, idempotency, receipt generation, and atomic Matrimony ID generation.
- Implement Bride Search & Groom Search with multi-filters, sorting, cursor pagination, Favourites, and Recently Viewed.
- Implement Configurable Porutham Horoscope Matching Engine and Partner Recommendation Engine with explanations and disclaimers.
- Implement Contact Requests, Accept/Reject, Contact Visibility, Block, Report, and permission-gated WhatsApp reveal.
- Implement complete Admin Dashboard (metrics, approval queue, member management, payment management, complaints, role management, system settings, audit logs).

## Phase 4: PWA, Capacitor Android Packaging, Testing & Deployment
- Implement PWA manifest, adaptive icons, install prompt, and offline fallback.
- Configure Capacitor Android (`@capacitor/android`), splash screen, app icon, and FCM push notifications.
- Run end-to-end tests (unit tests for Zod/matching/payment verification, Firestore rules tests, build & typecheck).
- Prepare deployment guide and verify all workflows with zero errors.
