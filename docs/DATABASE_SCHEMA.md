# Database Schema

## Connection Architecture

- **ODM**: Mongoose (`server/src/config/database.ts`)
- **Connection Pooling & Reuse**: Global connection cache (`global.__mongooseCache`) reuses active pooled connections (`maxPoolSize: 10`, `minPoolSize: 1`) across serverless invocations and standard server restarts.
- **Configuration**: `MONGODB_URI` is read exclusively from `server/.env` via `env.ts` and is never hardcoded.

## Implemented Collections (Phase 2)

### 1. `users` (`User`)
- **Purpose**: Authentication identity, role, verification status, lockout tracking, and registration progress.
- **Key Fields**: `matrimonyId` (unique), `email` (unique, lowercase), `mobile` (unique), `passwordHash` (`select: false`), `refreshTokenHashes` (`select: false`), `role` (`USER | ADMIN | SUPER_ADMIN`), `gender`, `isEmailVerified`, `isMobileVerified`, `isActive`, `isSuspended`, `isDeleted`, `deletedAt`, `failedLoginAttempts` (`select: false`), `lockUntil` (`select: false`), `registrationStep`, `registrationCompleted`.
- **Indexes**: Unique on `matrimonyId`, `email`, `mobile`; compound `{ role: 1, isActive: 1, isDeleted: 1 }`.

### 2. `profiles` (`Profile`)
- **Purpose**: Publicly searchable matrimonial profile data (explicitly separated from private contact details).
- **Key Fields**: `userId` (unique ref), `matrimonyId` (unique), `gender`, `fullName`, `dateOfBirth`, `age` (18–90), `heightCm` (120–230), `maritalStatus`, `religion`, `caste`, `subCaste`, `motherTongue`, `nativePlace`, `nativeDistrict`, `currentLocation` (`city`, `state`, `country`), `education`, `college`, `occupation`, `company`, `annualIncomeInr`, `familyDetails`, `photos`, `privacySettings`, `approvalStatus`, `isVerified`, `membershipTier`, `profileCompletion`, `isDeleted`, `deletedAt`.
- **Search Indexes**:
  - `{ gender: 1, approvalStatus: 1, isDeleted: 1, age: 1 }`
  - `{ religion: 1, caste: 1, motherTongue: 1 }`
  - `{ 'currentLocation.state': 1, 'currentLocation.city': 1 }`
  - `{ maritalStatus: 1, heightCm: 1, annualIncomeInr: 1 }`
  - `{ membershipTier: 1, createdAt: -1 }`

### 3. `privateProfiles` (`PrivateProfile`)
- **Purpose**: Sensitive contact, address, and identity verification metadata isolated from public search queries.
- **Key Fields**: `userId` (unique ref), `primaryEmail`, `primaryMobile`, `alternateMobile`, `whatsappNumber`, `residentialAddress`, `parentContactName`, `parentContactNumber`, `identityVerification` (`documentType`, `lastFourDigits` only), `adminNotes` (`select: false`), `isDeleted`, `deletedAt`.

### 4. `partnerPreferences` (`PartnerPreferences`)
- **Purpose**: Partner search criteria with validated min/max age and height ranges.
- **Key Fields**: `userId` (unique ref), `ageRange` (`min <= max`), `heightRangeCm` (`min <= max`), `maritalStatuses`, `religions`, `castes`, `motherTongues`, `educations`, `occupations`, `minAnnualIncomeInr`, `locations`, `doshamPreference`.

### 5. `horoscopeDetails` (`HoroscopeDetails`)
- **Purpose**: Tamil horoscope metadata and privacy flag.
- **Key Fields**: `userId` (unique ref), `rasi` (12 Tamil Rasis), `nakshatra` (27 Nakshatras), `lagnam`, `dosham` (`NONE | SEVVAI | RAHU_KETU | KALASARPA | OTHER`), `birthDate`, `birthTime`, `birthPlace`, `horoscopeDocumentUrl`, `horoscopeDocumentPublicId`, `isPublic`.
- **Indexes**: `{ rasi: 1, nakshatra: 1, dosham: 1 }`.

### 6. `matrimonyCounters` (`MatrimonyCounter`)
- **Purpose**: Atomic, concurrency-safe sequence generator for unique Matrimony IDs (e.g., `TM202600001`) via `findOneAndUpdate` `$inc`.

### 7. `adminLogs` (`AdminLog`)
- **Purpose**: Immutable administrative audit trail (`createdAt` only).
- **Key Fields**: `adminId`, `action`, `targetType`, `targetId`, `details`, `ipAddress`, `userAgent`.
- **Indexes**: `{ targetType: 1, targetId: 1, createdAt: -1 }`.

## Planned Collections (Upcoming Phases)

- `subscriptions`, `payments`, `conversations`

### Phase 7 Collections Implemented
- `shortlists` (`Shortlist`): `{ userId, targetUserId }` with unique index `{ userId: 1, targetUserId: 1 }`.
- `interests` (`Interest`): `{ senderId, receiverId, status, message, respondedAt }` with partial unique index for active (`PENDING` / `ACCEPTED`) interests.
- `blocks` (`Block`): `{ blockerId, blockedUserId }` with unique index `{ blockerId: 1, blockedUserId: 1 }`.
- `reports` (`ProfileReport`): `{ reporterId, reportedUserId, reason, details, status, reviewedBy, reviewedAt, resolutionNotes }`.
- `notifications` (`Notification`): `{ userId, type, title, message, relatedUserId, isRead }`.
- `adminLogs` (`AdminLog`, updated Phase 9): Immutable audit log (`pre('updateOne'/'deleteOne'/'findOneAndUpdate'/'findOneAndDelete')` mutation blockers) storing `adminId`, `action`, `targetType`, `targetId`, `previousState`, `newState`, `reason`, `ipAddress`, `userAgent`.
- `profiles` (`Profile`, updated Phase 9): Added `reviewHistory`, `rejectionReason`, `correctionNote`, `verificationEvidence`, `verifiedAt`, `verifiedBy`.
- `membershipPlans` (`MembershipPlan`): Configurable tiers (`FREE`, `BASIC`, `PREMIUM`, `PREMIUM_PLUS`) with `pricePaise`, `durationDays`, `interactionLimit`, `features`.
- `subscriptions` (`MembershipSubscription`): `{ userId, planId, tier, status, startDate, endDate, paymentId }`.
- `payments` (`Payment`): `{ userId, planId, tier, amountPaise, razorpayOrderId, razorpayPaymentId, razorpaySignatureVerified, status, actionType }` (deletion blocked via pre-hooks).
- `paymentWebhookEvents` (`PaymentWebhookEvent`): Unique `eventId` store for webhook idempotency.
- `refunds` (`Refund`): `{ paymentId, userId, amountPaise, reason, status, reviewedBy, resolutionNotes }`.
- `notifications` (`Notification`, updated Phase 11): `{ userId, type, category, title, message, relatedUserId, dedupeKey, isRead, deliveryStatus }` with unique sparse `{ userId: 1, dedupeKey: 1 }` deduplication index.
- `notificationPreferences` (`NotificationPreference`): `{ userId, emailEnabled, smsEnabled, inAppEnabled, matchNotifications, interestNotifications, membershipNotifications, marketingNotifications, securityAlertsEnabled (immutable: true) }`.
- `mediaFiles` (`MediaFile`): `{ userId, publicId, url, category, mimeType, sizeBytes, resourceType, isPrivate }`.
