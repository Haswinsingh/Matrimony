# Firestore Database Schema & Indexing Specification

All timestamps use Firestore `Timestamp`. All document IDs and references follow strict ownership and least-privilege access rules.

---

## 1. Collections Overview

| Collection | Doc ID | Purpose | Direct Client Read | Direct Client Write |
|---|---|---|---|---|
| `users` | `{uid}` | Account identity, role, auth flags, block list | Owner, Admin | Restricted fields by Owner; Role by Admin/Functions only |
| `profiles` | `{uid}` | Public/member-searchable matrimonial profile | Owner, Admin, Approved Members (only if `APPROVED` & `isDiscoverable`) | Draft fields by Owner; Status/MatrimonyID by Functions/Admin only |
| `profilePrivate` | `{uid}` | Sensitive PII: phone, email, address, WhatsApp, visibility | Owner, Admin | Owner (non-verified contact fields), Functions |
| `partnerPreferences` | `{uid}` | Preferred age, height, career, location, horoscope, family | Owner, Admin, Approved Members (non-PII matching) | Owner |
| `horoscopeDetails` | `{uid}` | Rasi, Nakshatra, Lagnam, Gothram, 12-house Rasi/Navamsam, Jathagam URL | Owner, Admin, Approved Members (excluding restricted docs if hidden) | Owner |
| `payments` | `{orderId}` | Razorpay orders, payment IDs, receipts, status | Owner (own orders), Admin | Cloud Functions ONLY |
| `contactRequests` | `{requestId}` | Sender->Receiver interest/contact request & status | Sender, Receiver, Admin | Cloud Functions (or validated create/respond rules) |
| `favourites` | `{uid}_{targetUid}` | Shortlisted profiles | Owner (`uid`), Admin | Owner (`uid`) |
| `recentlyViewed` | `{uid}_{targetUid}` | Recently viewed profile history | Owner (`uid`), Admin | Owner (`uid`) / Functions |
| `reports` | `{reportId}` | Abuse/fake profile complaints & admin resolution | Reporter (create/read own), Admin | Cloud Functions (`reportMember` & Admin `updateComplaintStatus`) |
| `notifications` | `{notificationId}` | In-app + push notification log (`deleted` soft-delete supported) | Recipient (`uid`, non-deleted), Admin | Cloud Functions ONLY (`read`/`deleted` flag update by Recipient) |
| `admins` | `{uid}` | Admin roster, permissions tier, active flag | Admin | Super Admin / Cloud Functions ONLY |
| `appSettings` | `{settingId}` | Fee config (`billing`), Porutham rules (`horoscopeRules`), platform config | Public/Auth read (non-secret config) | Admin ONLY |
| `auditLogs` | `{logId}` | Immutable security, approval, payment, role-change logs | Admin ONLY | Cloud Functions ONLY |
| `counters` | `{counterName}` | Atomic counters (e.g., `matrimonyIdSeq`) | None | Cloud Functions ONLY |

---

## 2. Detailed Collection Schemas

### 2.1 `users/{uid}`
```ts
{
  uid: string;
  role: 'BRIDE' | 'GROOM' | 'ADMIN';
  email: string | null;
  phoneNumber: string | null;
  phoneVerified: boolean;
  emailVerified: boolean;
  displayName: string;
  preferredLanguage: 'en' | 'ta';
  fcmTokens: string[];
  blockedUids: string[];
  accountStatus: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastLoginAt: Timestamp;
}
```

### 2.2 `profiles/{uid}` (Searchable / Approved Profile)
```ts
{
  uid: string;
  matrimonyId: string | null; // Assigned upon payment verification: e.g. "TM2026000142"
  role: 'BRIDE' | 'GROOM';
  gender: 'FEMALE' | 'MALE';
  status: 'DRAFT' | 'PENDING_PAYMENT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | 'DEACTIVATED';
  isDiscoverable: boolean; // True ONLY when status === 'APPROVED' and user enabled discovery
  isVerified: boolean; // True after admin verification
  verificationBadge: 'NONE' | 'VERIFIED';
  registrationStep: number; // 1..8
  rejectionReason: string | null;

  // Step 1: Personal (non-PII)
  fullName: string;
  dobYearMonth: string; // "YYYY-MM" (exact DOB kept in profilePrivate if needed)
  age: number;
  heightCm: number;
  heightLabel: string; // e.g., "5'6\" (168 cm)"
  religion: string;
  community: string;
  caste: string;
  maritalStatus: 'NEVER_MARRIED' | 'DIVORCED' | 'WIDOWED' | 'AWAITING_DIVORCE';
  nativePlace: string;
  nativeDistrict: string;
  currentLocation: string;
  currentCity: string;

  // Step 2: Education & Career
  qualification: string;
  educationLevel: 'DIPLOMA' | 'BACHELORS' | 'MASTERS' | 'DOCTORATE' | 'PROFESSIONAL' | 'OTHER';
  institution: string;
  occupation: string;
  occupationCategory: string;
  company: string;
  monthlySalaryInr: number;
  annualSalaryInr: number;
  workLocation: string;

  // Step 3: Family Summary (Non-PII — exact address/phones stored in profilePrivate)
  fatherOccupation: string;
  motherOccupation: string;
  brothersCount: number;
  brothersMarried: number;
  sistersCount: number;
  sistersMarried: number;
  familyBackground: string; // e.g., "Traditional / Moderate / Nuclear / Joint"

  // Step 4 Summary (for indexed search)
  rasi: string;
  nakshatra: string;
  lagnam: string;
  gothram: string;
  hasHoroscopeDoc: boolean;

  // Step 5: Photos
  mainPhotoUrl: string | null;
  additionalPhotoUrls: string[];

  // Search Normalization
  searchKeywords: string[]; // lowercase tokens for name/id/place/occupation
  matrimonyIdNormalized: string | null;

  // Lifecycle
  paymentStatus: 'UNPAID' | 'PAID';
  submittedAt: Timestamp | null;
  approvedAt: Timestamp | null;
  approvedBy: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

### 2.3 `profilePrivate/{uid}` (Strict PII — Owner & Admin Only)
```ts
{
  uid: string;
  mobileNumber: string;
  whatsappNumber: string | null;
  email: string;
  exactDob: string; // "YYYY-MM-DD"
  fatherName: string;
  motherName: string;
  familyAddress: string;
  familyIncomeInr: number | null;
  contactVisibility: 'ON_REQUEST' | 'HIDDEN';
  allowWhatsAppOnAccept: boolean;
  horoscopePrivateNotes: string | null;
  updatedAt: Timestamp;
}
```

### 2.4 `partnerPreferences/{uid}`
```ts
{
  uid: string;
  ageMin: number;
  ageMax: number;
  heightMinCm: number;
  heightMaxCm: number;
  preferredEducationLevels: string[];
  preferredOccupations: string[];
  minAnnualSalaryInr: number;
  preferredLocations: string[];
  preferredRasis: string[];
  preferredNakshatras: string[];
  preferredMaritalStatuses: string[];
  familyPreferences: string;
  updatedAt: Timestamp;
}
```

### 2.5 `horoscopeDetails/{uid}`
```ts
{
  uid: string;
  rasi: string;
  nakshatra: string;
  pada?: 1 | 2 | 3 | 4 | null;
  lagnam: string;
  gothram: string;
  dosham?: 'NO_DOSHAM' | 'CHEVVAI' | 'RAHU_KETU' | 'ANY' | 'NOT_SPECIFIED';
  doshamDetails?: string | null;
  birthDate: string; // "YYYY-MM-DD" (private)
  birthTime: string; // "HH:mm" (private)
  birthPlace: string; // private
  // 12-house arrays indexed 0..11 following South Indian clockwise house order (Meenam=0 .. Kumbam=11)
  rasiChart: { houseIndex: number; planets: string[] }[];
  navamsamChart: { houseIndex: number; planets: string[] }[];
  horoscopeDocUrl: string | null;
  horoscopeDocPath: string | null;
  horoscopeVisibility?: 'MEMBERS' | 'AUTHORIZED_ONLY' | 'HIDDEN';
  allowCompatibilityCheck?: boolean;
  updatedAt: Timestamp;
}
```

### 2.6 `payments/{orderId}`
```ts
{
  orderId: string; // Razorpay order_id
  uid: string;
  purpose: 'REGISTRATION_FEE';
  amountPaise: number; // 10000 (₹100)
  currency: 'INR';
  status: 'CREATED' | 'CAPTURED' | 'FAILED';
  razorpayPaymentId: string | null;
  razorpaySignatureVerified: boolean;
  webhookVerified: boolean;
  receiptNumber: string | null; // e.g., "RCPT-2026-000142"
  method: string | null;
  failureReason: string | null;
  createdAt: Timestamp;
  capturedAt: Timestamp | null;
  updatedAt: Timestamp;
}
```

### 2.7 `contactRequests/{requestId}`
```ts
{
  requestId: string;
  senderUid: string;
  receiverUid: string;
  senderMatrimonyId: string;
  receiverMatrimonyId: string;
  message: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';
  respondedAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

### 2.8 `favourites/{uid}_{targetUid}`
```ts
{
  id: string;
  uid: string;
  targetUid: string;
  createdAt: Timestamp;
}
```

### 2.9 `recentlyViewed/{uid}_{targetUid}`
```ts
{
  id: string;
  uid: string;
  targetUid: string;
  viewedAt: Timestamp;
}
```

### 2.10 `reports/{reportId}`
```ts
{
  reportId: string;
  reporterUid: string;
  reportedUid: string;
  reportedMatrimonyId: string;
  reason: 'FAKE_PROFILE' | 'INAPPROPRIATE_CONTENT' | 'HARASSMENT' | 'SCAM' | 'OTHER';
  description: string;
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';
  adminNotes: string | null;
  resolvedBy: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

### 2.11 `notifications/{notificationId}`
```ts
{
  notificationId: string;
  uid: string;
  type: 'PAYMENT_SUCCESS' | 'PROFILE_APPROVED' | 'PROFILE_REJECTED' | 'CONTACT_REQUEST' | 'CONTACT_ACCEPTED' | 'SYSTEM';
  titleEn: string;
  titleTa: string;
  bodyEn: string;
  bodyTa: string;
  link: string | null;
  read: boolean;
  createdAt: Timestamp;
}
```

### 2.12 `admins/{uid}`
```ts
{
  uid: string;
  email: string;
  displayName: string;
  adminLevel: 'SUPER_ADMIN' | 'MODERATOR';
  active: boolean;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

### 2.13 `appSettings/{settingId}`
- `appSettings/billing`: `{ registrationFeeInr: 100, currency: 'INR', taxInclusive: true, updatedAt, updatedBy }`
- `appSettings/horoscopeRules`: `{ ruleSetVersion: string, versionNumber: number, minimumPassCount: number, rules: Record<PoruthamKey, PoruthamRuleConfig>, disclaimerEn: string, disclaimerTa: string, updatedAt, updatedBy }`
- `horoscopeCompatibility/{pairId}`: server-computed compatibility report cache containing Matrimony IDs, non-private summaries, 10 Porutham rule statuses (`PASS` / `FAIL` / `INDETERMINATE` / `NOT_CONFIGURED`), rule-set version, and calculation timestamp. Never contains birthDate/birthTime/birthPlace/horoscopeDocPath.
- `appSettings/platform`: `{ maintenanceMode: boolean, registrationsOpen: boolean, supportEmail: string, supportPhone: string, updatedAt }`

### 2.14 `auditLogs/{logId}`
```ts
{
  logId: string;
  actorUid: string;
  actorRole: 'BRIDE' | 'GROOM' | 'ADMIN' | 'SYSTEM';
  action: string; // e.g. "PROFILE_APPROVED", "PAYMENT_CAPTURED", "ADMIN_ADDED", "PROFILE_SUSPENDED"
  targetCollection: string;
  targetId: string;
  metadata: Record<string, unknown>;
  createdAt: Timestamp;
}
```

---

## 3. Composite Indexes (`firebase/firestore.indexes.json`)
Key composite indexes required for Bride/Groom Search, Admin Queues, Payments, and Notifications:
1. `profiles`: `(gender ASC, status ASC, isDiscoverable ASC, age ASC)`
2. `profiles`: `(gender ASC, status ASC, isDiscoverable ASC, heightCm ASC)`
3. `profiles`: `(gender ASC, status ASC, isDiscoverable ASC, annualSalaryInr DESC)`
4. `profiles`: `(gender ASC, status ASC, isDiscoverable ASC, approvedAt DESC)`
5. `profiles`: `(gender ASC, status ASC, isDiscoverable ASC, rasi ASC, age ASC)`
6. `profiles`: `(gender ASC, status ASC, isDiscoverable ASC, nakshatra ASC, age ASC)`
7. `profiles`: `(status ASC, submittedAt ASC)` (Admin approval queue)
8. `payments`: `(uid ASC, createdAt DESC)`
9. `payments`: `(status ASC, createdAt DESC)`
10. `contactRequests`: `(receiverUid ASC, status ASC, createdAt DESC)`
11. `contactRequests`: `(senderUid ASC, status ASC, createdAt DESC)`
12. `notifications`: `(uid ASC, createdAt DESC)`
13. `reports`: `(status ASC, createdAt DESC)`
14. `auditLogs`: `(createdAt DESC)`
