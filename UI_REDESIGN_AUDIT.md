# Tamil Matrimony — Full UI/UX Redesign Audit (`UI_REDESIGN_AUDIT.md`)

**Date:** 2026-12-01  
**Scope:** Existing `client/` React + TypeScript + Vite + Tailwind CSS application (preserving 100% of backend contracts, routes, Zod validations, and business logic).

---

## 1. Architecture & Dependencies

- **Framework:** React 19, TypeScript 5.8, Vite 6.2, Tailwind CSS 4.0 (`@tailwindcss/vite`)
- **Routing:** `react-router-dom` v7 (`BrowserRouter`, `ProtectedRoute`, `GuestRoute`)
- **Forms & Validation:** `react-hook-form` + `@hookform/resolvers` + `zod` (`src/validations/auth.ts`, `src/validations/registration.ts`)
- **State & Auth:** `AuthContext` (`src/contexts/AuthContext.tsx`) with HTTP-only refresh cookie + CSRF double-submit cookie (`tm_csrf_token` / `X-CSRF-Token`) + in-memory access token via `axios` interceptors (`src/services/api.ts`)
- **i18n:** `i18next` + `react-i18next` (`en.json`, `ta.json` — English & Tamil bilingual support)
- **Icons & Motion:** `lucide-react` (`^0.483.0`), `framer-motion` (`^12.5.0`)
- **PWA:** `vite-plugin-pwa` (`client/vite.config.ts`)

---

## 2. Complete Route & Page Inventory

### Public Routes (`MainLayout` -> `Navbar` + `<Outlet />` + `Footer`)
| Route | Page Component | Key Features & API Integrations |
|---|---|---|
| `/` | `HomePage` | Hero section, `SearchBar` (gender, ageFrom, ageTo, location, community), illustrative recent & featured `ProfileCard`s, How It Works (4 steps), Why Families Trust Us (4 pillars), Membership Benefits CTA, Illustrative Community Stories, Testimonials, FAQ Accordion |
| `/about` | `AboutPage` | Mission card, 3 Core Principles cards, CTA to `/register` |
| `/how-it-works` | `HowItWorksPage` | 4-step workflow grid + CTAs to `/register` and `/plans` |
| `/plans` | `MembershipPlansPage` | Fetches `GET /memberships/plans` with fallback to localized 4 plans (Free, Basic, Premium [Most Popular], Premium Plus); routes authenticated users to `/checkout?tier=...` and guests to `/register` |
| `/contact` | `ContactPage` | Support office card + Zod-validated contact form (`name`, `email`, `subject`, `message`) |
| `/faq` | `FaqPage` | Expandable FAQ accordion |
| `/privacy-policy` | `PrivacyPolicyPage` | Structured Privacy Policy content |
| `/terms` | `TermsPage` | Structured Terms & Conditions content |
| `*` | `HomePage` | Fallback route |

### Guest-Only Routes (`GuestRoute`)
| Route | Page Component | Key Features & API Integrations |
|---|---|---|
| `/login` | `LoginPage` | Bride/Groom portal mode toggle, Zod validation (`loginFormSchema`), `POST /auth/login` via `useAuth().login()`, password input, error alert, forgot password & register links |
| `/register` | `RegisterPage` | Bride/Groom gender selector, `fullName`, `email`, `mobile`, `password`, `confirmPassword` with `registerFormSchema`, `POST /auth/register`, redirects to `/verify-account` |
| `/forgot-password` | `ForgotPasswordPage` | `identifier` + `channel` (`EMAIL` \| `MOBILE`), `POST /auth/forgot-password`, link to `/reset-password` |
| `/reset-password` | `ResetPasswordPage` | `identifier`, 6-digit `otp`, `newPassword`, `POST /auth/reset-password`, redirects to `/login` |

### Protected Member Routes (`ProtectedRoute`)
| Route | Page Component | Key Features & API Integrations |
|---|---|---|
| `/verify-account` | `VerifyAccountPage` | Email & Mobile 6-digit OTP verification (`POST /auth/verify-email`, `POST /auth/verify-mobile`), resend OTP (`POST /auth/resend-otp`), continue to `/dashboard` |
| `/complete-registration` | `RegistrationWizardPage` -> `RegistrationWizard` | 8-step wizard (`POST /registration/start`, `PATCH /registration/save-progress`, `POST /registration/upload-photo`, `DELETE /registration/photo/:id`, `PATCH /registration/reorder-photos`, `POST /registration/upload-horoscope`, `POST /registration/submit`): Account summary, Personal details (with live calculated age), Education & Career, Family Details, Horoscope & document upload, Partner Preferences, Photo gallery reorder/delete/upload, Review & Consent |
| `/checkout` | `CheckoutPage` | Loads `GET /memberships/plans`, creates Razorpay order (`POST /payments/create-order`), loads Razorpay Checkout SDK, verifies signature (`POST /payments/verify`), routes to `/payment/success` or `/payment/failure` |
| `/payment/success` | `PaymentSuccessPage` | Displays activated tier confirmation & links to `/dashboard/membership` and `/dashboard` |
| `/payment/failure` | `PaymentFailurePage` | Displays verification failure notice & links to `/plans` and `/dashboard` |

### Member Dashboard Routes (`DashboardLayout` under `/dashboard`)
| Route | Page Component | Key Features & API Integrations |
|---|---|---|
| `/dashboard` | `OverviewPage` | `GET /profiles/me`, welcome banner, Matrimony ID, completion progress bar, approval status, membership tier, visibility, photo count, email/mobile verification cards, quick actions |
| `/dashboard/search` | `AdvancedSearchPage` + `SearchResultsPage` | `GET /search` with 19 filters (gender, ageMin/Max, heightMin/Max, maritalStatus, religion, caste, motherTongue, education, occupation, minIncome, country, state, district, city, rasi, nakshatra, dosham, sort), pagination, loading/empty/error states |
| `/dashboard/matches` | `RecommendedMatchesPage` | `GET /matches` weighted preference match % with matched/differing criteria explanations |
| `/dashboard/profile` | `MyProfilePage` | `GET /profiles/me` & `PATCH /profiles/me` full profile editing + completion indicator + toast |
| `/dashboard/profile/:id` | `ProfileDetailsPage` | `GET /profiles/:id`, photo gallery, send/status interest (`POST /interests`), shortlist toggle (`POST/DELETE /shortlists`), report (`ReportProfileDialog` -> `POST /reports`), block (`POST /blocks`), match breakdown, education/career, family, horoscope, authorized contact details |
| `/dashboard/preferences` | `PreferencesPage` | `GET /preferences/me` & `PATCH /preferences/me` partner preference management |
| `/dashboard/horoscope` | `HoroscopeDashboardPage` | `GET /horoscope/me`, `PATCH /horoscope/me`, planetary positions builder, horoscope document upload, South Indian `HoroscopeChart` with print summary, link to `/dashboard/compatibility` |
| `/dashboard/compatibility` | `CompatibilitySearchPage` | Matrimony ID lookup navigating to `/dashboard/compatibility/:id` |
| `/dashboard/compatibility/:id` | `CompatibilityReportPage` | `GET /horoscope/compatibility/:id` + `HoroscopeComparison` (Bride/Groom summary, 10-Porutham rules, unavailable notice when missing) |
| `/dashboard/photos` | `PhotosPage` | Upload photo, set primary, reorder, delete with `ConfirmDialog` |
| `/dashboard/shortlists` | `ShortlistedProfilesPage` | `GET /shortlists`, `DELETE /shortlists/:targetUserId` |
| `/dashboard/interests` | `SentInterestsPage` | `GET /interests/sent`, `PATCH /interests/:id/withdraw` |
| `/dashboard/interests/received` | `ReceivedInterestsPage` | `GET /interests/received`, `PATCH /interests/:id/respond` (`ACCEPTED` \| `REJECTED`) |
| `/dashboard/blocks` | `BlockedProfilesPage` | `GET /blocks`, `DELETE /blocks/:id` |
| `/dashboard/membership` | `MembershipDashboardPage` | `GET /memberships/current`, `GET /memberships/history`, Renew & Upgrade links |
| `/dashboard/payments` | `PaymentHistoryPage` | `GET /payments/history`, `POST /payments/refunds` |
| `/dashboard/notifications` | `NotificationCenterPage` | `GET /notifications`, unread filter, mark read (`PATCH /notifications/:id/read`), mark all read (`PATCH /notifications/read-all`), delete (`DELETE /notifications/:id`) |
| `/dashboard/notification-preferences` | `NotificationPreferencesPage` | `GET/PATCH /notification-preferences` |
| `/dashboard/privacy` | `PrivacySettingsPage` | `GET/PATCH /users/me/settings` |
| `/dashboard/settings` | `AccountSettingsPage` | Change password (`POST /auth/change-password`), active session count, logout/logout-all, deactivate account (`POST /users/me/deactivate`) |

### Admin Routes (`ProtectedRoute allowedRoles={['ADMIN', 'SUPER_ADMIN']}` -> `AdminLayout` under `/admin`)
| Route | Page Component | Key Features & API Integrations |
|---|---|---|
| `/admin` | `AdminOverviewPage` | `GET /admin/dashboard` — 10 live analytics stat cards + recent activity feed |
| `/admin/members` | `MemberManagementPage` | `GET /admin/members` — filter by Matrimony ID/name, gender, approvalStatus (`PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`), location |
| `/admin/members/:id` | `MemberDetailsPage` | `GET /admin/members/:id`, approve/request corrections/reject (`PATCH /admin/approvals/:id`), manual verification (`PATCH /admin/verification/:id`), suspend/restore (`PATCH /admin/members/:id/status`), photo gallery & review history |
| `/admin/approvals` | `PendingApprovalsPage` | `GET /admin/approvals` — pending profile approval queue |
| `/admin/verification` | `ProfileVerificationPage` | `GET /admin/members` filtered for unverified members |
| `/admin/reports` | `ReportManagementPage` | `GET /admin/reports`, `PATCH /admin/reports/:id` (`ACTION_TAKEN`, `REVIEWED`, `DISMISSED`) |
| `/admin/payments` | `AdminPaymentsPage` | `GET /admin/payments` analytics cards, status filter, payment table, refund queue (`PATCH /admin/refunds/:id`) |
| `/admin/logs` | `AdminActivityLogsPage` | `GET /admin/logs` audit trail |
| `/admin/administrators` | `AdminManagementPage` (`SUPER_ADMIN` only) | `GET/POST /admin/administrators`, `PATCH /admin/administrators/:id` |

---

## 3. UI/UX Redesign Gaps Identified

1. **Inconsistent Visual Surface:** Currently uses flat solid white cards (`bg-white`), `#FAF6F0` background, and flat `#6B1D2F` maroon blocks rather than a unified frosted glassmorphism system (`#F5F3F8` / `#EEEAF4` atmospheric backdrop, `#8B2452` primary brand, `#C46A8B` secondary brand, `#D9A441` gold accent, `#25212A` / `#77717D` typography, `backdrop-filter: blur(18px)` surfaces with `rgba(255,255,255,0.58)` and `rgba(255,255,255,0.72)` borders).
2. **Missing Dedicated Glassmorphism Component Primitives:** Need reusable `GlassCard`, `GlassPanel`, `GlassBadge`, `GlassStatCard`, `GlassTabs`, `GlassModal`, `GlassDropdown`, `GlassPagination`, `GlassAccordion`, `GlassFilterPanel`, and unified glass styling on `Button`, `Input`, `Select`, `Navbar`, `MobileNavigation`, `Footer`, `DashboardLayout`, `AdminLayout`, `Toast`, `ConfirmDialog`, `LoadingSkeleton`, `EmptyState`, and `ErrorState`.
3. **Auth & Onboarding UX:** Add password visibility toggles on password inputs, split-screen editorial glass layout on Login/Register/Forgot/Reset/Verify pages, enhanced OTP resend cooldown feedback, and elevated multi-step glass wizard ergonomics.
4. **Responsive Navigation & Mobile Ergonomics:** Add touch-friendly mobile bottom quick bar / refined glass drawers for mobile dashboards and tables without breaking desktop multi-column layouts or test selectors.
5. **Accessibility & Reduced Motion:** Ensure strong WCAG-compliant text contrast over frosted glass, visible focus rings, `@supports not (backdrop-filter: blur(1px))` graceful fallbacks, and `prefers-reduced-motion` compliance.
