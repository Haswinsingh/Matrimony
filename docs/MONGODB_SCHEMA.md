# MongoDB Collection Mapping

The backend uses Mongoose models with explicit collection names. Firestore source IDs are preserved in `legacyFirestoreId`; they are not reused as MongoDB `_id` values, so native ObjectId `_id` values remain in place. Firebase UIDs and business IDs remain strings.

| Firestore collection | Mongoose model | MongoDB collection | Key safeguards |
|---|---|---|---|
| `admins` | Admin | `admins` | Unique Firebase UID |
| `appSettings` | AppSetting | `appSettings` | Unique setting ID |
| `auditLogs` | AuditLog | `auditLogs` | Unique log ID |
| `blockedMembers` | BlockedMember | `blockedMembers` | Unique blocker/blocked pair |
| `contactRequests` | ContactRequest | `contactRequests` | Unique request ID, sender/receiver indexes |
| `conversations` | Conversation | `conversations` | Unique conversation ID, participant index |
| `counters` | Counter | `counters` | Atomic `_id` + `$inc` counters |
| `events` | Event | `events` | Unique event ID and published-event indexes |
| `eventCheckIns` | EventCheckIn | `eventCheckIns` | Unique event/member check-in |
| `eventPayments` | EventPayment | `eventPayments` | Unique order/payment identifiers |
| `eventRegistrations` | EventRegistration | `eventRegistrations` | Unique registration ID and event/member pair |
| `favourites` | Shortlist | `shortlists` | Unique owner/target; legacy collection ID retained |
| `horoscopeCompatibility` | HoroscopeCompatibility | `horoscopeCompatibility` | Unique report ID |
| `horoscopeDetails` | HoroscopeDetail | `horoscopeDetails` | Unique Firebase UID |
| `messages` | Message | `messages` | Unique message ID and conversation/time index |
| `notifications` | Notification | `notifications` | Recipient/time and dedupe indexes |
| `notificationPreferences` | NotificationPreference | `notificationPreferences` | Unique Firebase UID |
| `partnerPreferences` | PartnerPreference | `partnerPreferences` | Unique Firebase UID |
| `payments` | Payment | `payments` | Unique order/payment IDs |
| `presence` | Presence | `presence` | Unique Firebase UID and 30-day TTL |
| `privacySettings` | PrivacySetting | `privacySettings` | Unique Firebase UID |
| `profileInterests` | ProfileInterest | `profileInterests` | Unique caller/target pair |
| `profilePrivate` | ProfilePrivate | `profilePrivates` | Unique Firebase UID; private fields isolated |
| `profiles` | Profile | `profiles` | Unique Firebase UID and partial unique Matrimony ID |
| `rateLimits` | RateLimit | `rateLimits` | Unique limit ID |
| `recentlyViewed` | RecentlyViewed | `recentlyVieweds` | Owner/time index; legacy document key retained |
| `reports` | Report | `reports` | Unique report ID |
| `supportInquiries` | SupportInquiry | `supportInquiries` | Unique inquiry ID |
| `whatsappConsents` | WhatsAppConsent | `whatsappConsents` | Unique consent and conversation/member |
| `users` | User | `users` | Unique Firebase UID |

Mongoose's default pluralization is retained where configured by the model; Firestore source names are explicitly mapped to the destination collection names shown above. Confirm collection names using `Model.collection.name` before running a migration.

## Sensitive and financial fields

- `profilePrivate` holds exact DOB, contact details, and family address separately from searchable profile data.
- Payment records retain Razorpay order/payment IDs and distinguish matrimony and event payment collections.
- Razorpay `CAPTURED` is normalized to the backend payment status `SUCCESS` while preserving original financial identifiers.
- Event refunds update the corresponding payment and release event seats only when the refund is complete.
- Each imported record contains a `legacyFirestoreId` used for verification and MongoDB-only rollback.

## Runtime model coverage

The test suite verifies that each known Firestore collection resolves to a loaded model and expected collection name. Collections discovered in Firestore but lacking a model are migration blockers, not silently skipped.
