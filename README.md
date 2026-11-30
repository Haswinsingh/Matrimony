# Tamil Matrimony Platform

A production-ready, security-first Tamil Matrimony web and PWA platform built with React, TypeScript, Tailwind CSS, Node.js, Express, and MongoDB Atlas.

## Project Structure

- `client/` — React + Vite + TypeScript + Tailwind CSS + PWA frontend
- `server/` — Node.js + Express + TypeScript REST API backend
- `shared/` — Shared TypeScript domain contracts
- `docs/` — Architecture, database schema, API, security, and deployment documentation

## Implemented Phases

- **Phase 1**: Monorepo initialization, Express + TypeScript security baseline, React + Vite + Tailwind + PWA + i18n (`en`/`ta`) frontend shell.
- **Phase 2**: MongoDB Atlas connection pooling (`server/src/config/database.ts`), 7 core Mongoose schemas (`User`, `Profile`, `PrivateProfile`, `PartnerPreferences`, `HoroscopeDetails`, `MatrimonyCounter`, `AdminLog`), explicit response DTOs, and isolated `mongodb-memory-server` test suite.
- **Phase 3**: Full authentication & authorization system (bcrypt hashing, short-lived JWTs, refresh token rotation with reuse detection, CSRF double-submit protection, OTP verification with expiry/attempt limits, account lockout, RBAC, one-time `SUPER_ADMIN` provisioning, and React auth UI with silent refresh).
- **Phase 4**: Complete Tamil Matrimony design system (`#6B1D2F`, `#FAF6F0`, `#D4AF37`, `#221F1F`), reusable UI components, responsive `Navbar`/`MobileNavigation`/`Footer`, full bilingual (`en`/`ta`) homepage, 7 public pages, and upgraded Auth UI.
- **Phase 5**: 8-step matrimonial registration wizard (`RegistrationWizard`, `StepProgress`), bilingual Tamil/English Rasi/Nakshatra/Dosham selectors, Cloudinary + magic-byte file upload validation, save & resume progress, and admin approval submission.
- **Phase 6**: Member Dashboard with responsive 11-item sidebar (`DashboardLayout`), Overview stats, My Profile editor, Partner Preferences, Horoscope management, Photo manager, Privacy Settings, and Account Settings (password change, active sessions, deactivation request).
- **Phase 7**: Advanced Partner Search (16+ filters, sorting, pagination), weighted preference-alignment matching engine, Profile Details with mutual-acceptance contact authorization, Shortlists, Interests (send/withdraw/accept/reject + notifications), Block/Unblock, and Profile Reporting.
- **Phase 8**: Tamil Horoscope & 10-Porutham Compatibility Module (South Indian 12-house Rasi chart with optional planetary positions, printable summary, traditional 10-Porutham rules with methodology notes, and strict horoscope visibility enforcement).
- **Phase 9**: Admin Dashboard & Member Management (`AdminLayout`, live analytics, pending approval queue with review history, member search/suspend/restore, manual verification, report resolution, `SUPER_ADMIN`-only administrator provisioning, and immutable `AdminLog` audit trail).
- **Phase 10**: Razorpay Payments & Membership Management (4 configurable tiers, server-side order creation, HMAC-SHA256 signature & raw-body webhook verification with idempotency, subscription expiry/renewal, refund requests, and admin revenue analytics).
- **Phase 11**: Notifications & Cloud File Management (Notification Center, Bell/Dropdown, Email/SMS retry delivery with Resend/MSG91, bilingual HTML templates, Notification Preferences, and signed private Cloudinary file uploads).

## Quick Start

1. Copy `.env.example` to `server/.env` and `client/.env` and fill in your values.
2. Install dependencies:
   - `npm --prefix server install`
   - `npm --prefix client install`
3. Run development servers:
   - `npm run dev:server`
   - `npm run dev:client`
4. Run builds and tests:
   - `npm run build`
   - `npm test`

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Security](docs/SECURITY.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Environment Setup](docs/ENVIRONMENT_SETUP.md)
