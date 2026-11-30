/**
 * Backend domain contracts synchronized with shared/types/domain.ts.
 * Kept local inside functions/src so `firebase deploy --only functions`
 * packages self-contained TypeScript sources cleanly.
 */

export type UserRole = 'BRIDE' | 'GROOM' | 'ADMIN';

export type Gender = 'FEMALE' | 'MALE';

export type ProfileStatus =
  | 'DRAFT'
  | 'PENDING_PAYMENT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'DEACTIVATED';

export type MaritalStatus =
  | 'NEVER_MARRIED'
  | 'DIVORCED'
  | 'WIDOWED'
  | 'AWAITING_DIVORCE';

export type EducationLevel =
  | 'DIPLOMA'
  | 'BACHELORS'
  | 'MASTERS'
  | 'DOCTORATE'
  | 'PROFESSIONAL'
  | 'OTHER';

export type PaymentStatus = 'CREATED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';

export type ContactRequestStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | 'BLOCKED';

export type NotificationType =
  | 'PAYMENT_SUCCESS'
  | 'PAYMENT_FAILED'
  | 'PROFILE_APPROVED'
  | 'PROFILE_REJECTED'
  | 'PROFILE_SUSPENDED'
  | 'PROFILE_REACTIVATED'
  | 'CONTACT_REQUEST'
  | 'CONTACT_ACCEPTED'
  | 'CONTACT_REJECTED'
  | 'CONTACT_CANCELLED'
  | 'NEW_MESSAGE'
  | 'WHATSAPP_CONSENT_REQUEST'
  | 'WHATSAPP_CONSENT_ACCEPTED'
  | 'EVENT_ANNOUNCEMENT'
  | 'EVENT_REGISTRATION_CONFIRMED'
  | 'EVENT_REMINDER'
  | 'EVENT_CANCELLED'
  | 'EVENT_POSTPONED'
  | 'EVENT_UPDATED'
  | 'EVENT_CHECKED_IN'
  | 'ADMIN_ANNOUNCEMENT'
  | 'SYSTEM';

export type ReportReason =
  | 'FAKE_PROFILE'
  | 'INAPPROPRIATE_CONTENT'
  | 'INAPPROPRIATE_MESSAGE'
  | 'INAPPROPRIATE_IMAGE'
  | 'HARASSMENT'
  | 'SCAM'
  | 'OTHER';

export type ReportStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';

export type AdminLevel = 'SUPER_ADMIN' | 'MODERATOR';

export type EmploymentType =
  | 'PRIVATE'
  | 'GOVERNMENT'
  | 'BUSINESS'
  | 'SELF_EMPLOYED'
  | 'NOT_WORKING';

export type FamilyType = 'NUCLEAR' | 'JOINT';

export type FamilyStatus = 'MIDDLE_CLASS' | 'UPPER_MIDDLE' | 'AFFLUENT' | 'TRADITIONAL';

export type FamilyValues = 'TRADITIONAL' | 'MODERATE' | 'LIBERAL';

export type DoshamPreference = 'NO_DOSHAM' | 'CHEVVAI' | 'RAHU_KETU' | 'ANY' | 'NOT_SPECIFIED';

export type SupportedLanguage = 'en' | 'ta';

export interface HoroscopeHouse {
  houseIndex: number;
  planets: string[];
}

export interface UserDocument {
  uid: string;
  role: UserRole;
  email: string | null;
  phoneNumber: string | null;
  phoneVerified: boolean;
  emailVerified: boolean;
  displayName: string;
  preferredLanguage: SupportedLanguage;
  fcmTokens: string[];
  blockedUids: string[];
  accountStatus: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
  createdAt: FirebaseFirestore.Timestamp | string;
  updatedAt: FirebaseFirestore.Timestamp | string;
  lastLoginAt: FirebaseFirestore.Timestamp | string;
}

export interface PublicProfileDocument {
  uid: string;
  matrimonyId: string | null;
  role: 'BRIDE' | 'GROOM';
  gender: Gender;
  status: ProfileStatus;
  isDiscoverable: boolean;
  isVerified: boolean;
  verificationBadge: 'NONE' | 'VERIFIED';
  registrationStep: number;
  rejectionReason: string | null;

  fullName: string;
  dobYearMonth: string;
  age: number;
  heightCm: number;
  heightLabel: string;
  religion: string;
  community: string;
  caste: string;
  motherTongue?: string;
  maritalStatus: MaritalStatus;
  nativePlace: string;
  nativeDistrict: string;
  nativeState?: string;
  currentLocation: string;
  currentCity: string;

  qualification: string;
  educationLevel: EducationLevel;
  institution: string;
  occupation: string;
  occupationCategory: string;
  employmentType?: EmploymentType;
  company: string;
  monthlySalaryInr: number;
  annualSalaryInr: number;
  workLocation: string;

  fatherOccupation: string;
  motherOccupation: string;
  brothersCount: number;
  brothersMarried: number;
  sistersCount: number;
  sistersMarried: number;
  familyBackground: string;
  familyType?: FamilyType;
  familyStatus?: FamilyStatus;
  familyValues?: FamilyValues;

  rasi: string;
  nakshatra: string;
  lagnam: string;
  gothram: string;
  dosham?: DoshamPreference;
  hasHoroscopeDoc: boolean;

  mainPhotoUrl: string | null;
  additionalPhotoUrls: string[];

  searchKeywords: string[];
  matrimonyIdNormalized: string | null;

  paymentStatus: 'UNPAID' | 'PAID';
  submittedAt: FirebaseFirestore.Timestamp | string | null;
  approvedAt: FirebaseFirestore.Timestamp | string | null;
  approvedBy: string | null;
  createdAt: FirebaseFirestore.Timestamp | string;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export interface ProfilePrivateDocument {
  uid: string;
  mobileNumber: string;
  whatsappNumber: string | null;
  email: string;
  exactDob: string;
  fatherName: string;
  motherName: string;
  familyAddress: string;
  familyIncomeInr: number | null;
  contactVisibility: 'ON_REQUEST' | 'HIDDEN';
  allowWhatsAppOnAccept: boolean;
  horoscopePrivateNotes: string | null;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export interface PartnerPreferencesDocument {
  uid: string;
  ageMin: number;
  ageMax: number;
  heightMinCm: number;
  heightMaxCm: number;
  preferredEducationLevels: EducationLevel[];
  preferredOccupations: string[];
  minAnnualSalaryInr: number;
  preferredLocations: string[];
  preferredRasis: string[];
  preferredNakshatras: string[];
  preferredMaritalStatuses: MaritalStatus[];
  familyPreferences: string;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export type HoroscopeVisibility = 'MEMBERS' | 'AUTHORIZED_ONLY' | 'HIDDEN';

export type PoruthamKey =
  | 'DINA'
  | 'GANA'
  | 'MAHENDRA'
  | 'STHREE_DHEERGAM'
  | 'YONI'
  | 'RASI'
  | 'RASI_ATHIPATHI'
  | 'VASYA'
  | 'RAJJU'
  | 'VEDHA';

export type PoruthamRuleStatus = 'PASS' | 'FAIL' | 'INDETERMINATE' | 'NOT_CONFIGURED';

export type PoruthamEvaluationMode =
  | 'NAKSHATRA_COUNT_DISTANCES'
  | 'CATEGORY_PAIR_MATRIX'
  | 'RASI_PAIR_OR_DISTANCE'
  | 'DISJOINT_GROUP_RULE'
  | 'FORBIDDEN_PAIR_LIST';

export type CompatibilityOverallStatus =
  | 'MATCHED'
  | 'PARTIAL_MATCH'
  | 'NOT_COMPATIBLE'
  | 'INSUFFICIENT_DATA'
  | 'NOT_CONFIGURED';

export interface PoruthamRuleTableConfig {
  countDirection?: 'BRIDE_TO_GROOM' | 'GROOM_TO_BRIDE';
  passValues?: number[];
  passMinCount?: number;
  exceptionPairs?: Array<[string, string]>;
  categoryBy?: 'NAKSHATRA' | 'RASI';
  itemCategoryMap?: Record<string, string>;
  pairOutcomes?: Record<string, Record<string, 'PASS' | 'FAIL' | 'INDETERMINATE'>>;
  allowedRasiPairs?: Record<string, string[]>;
  rasiPassDistances?: number[];
  groupMap?: Record<string, string>;
  disallowSameGroup?: boolean;
  incompatiblePairs?: Array<[string, string]>;
  verifiedNakshatras?: string[];
}

export interface PoruthamRuleConfig {
  key: PoruthamKey;
  nameEn: string;
  nameTa: string;
  enabled: boolean;
  configured: boolean;
  source: string | null;
  version: string | null;
  mode: PoruthamEvaluationMode;
  interpretationPassEn?: string | null;
  interpretationPassTa?: string | null;
  interpretationFailEn?: string | null;
  interpretationFailTa?: string | null;
  table?: PoruthamRuleTableConfig | null;
}

export interface HoroscopeRulesDocument {
  ruleSetVersion: string;
  versionNumber: number;
  minimumPassCount: number;
  minimumScore?: number;
  rules: Record<PoruthamKey, PoruthamRuleConfig>;
  disclaimerEn: string;
  disclaimerTa: string;
  updatedAt: FirebaseFirestore.Timestamp | string;
  updatedBy: string | null;
}

export interface PoruthamRuleResult {
  key: PoruthamKey;
  nameEn: string;
  nameTa: string;
  status: PoruthamRuleStatus;
  enabled: boolean;
  configured: boolean;
  source: string | null;
  version: string | null;
  explanationEn: string;
  explanationTa: string;
  traditionalInterpretationEn: string | null;
  traditionalInterpretationTa: string | null;
}

export interface MemberHoroscopeSummary {
  uid: string;
  matrimonyId: string | null;
  fullName: string;
  gender: Gender;
  rasi: string;
  nakshatra: string;
  pada: number | null;
  lagnam: string;
  dosham: DoshamPreference;
  hasHoroscopeDoc: boolean;
}

export interface HoroscopeCompatibilityReport {
  reportId: string;
  brideUid: string;
  groomUid: string;
  brideMatrimonyId: string | null;
  groomMatrimonyId: string | null;
  brideSummary: MemberHoroscopeSummary;
  groomSummary: MemberHoroscopeSummary;
  results: PoruthamRuleResult[];
  configuredResults: PoruthamRuleResult[];
  unconfiguredRules: PoruthamRuleResult[];
  indeterminateResults: PoruthamRuleResult[];
  passedCount: number;
  failedCount: number;
  indeterminateCount: number;
  unconfiguredCount: number;
  configuredCount: number;
  minimumPassCount: number;
  overallStatus: CompatibilityOverallStatus;
  ruleSetVersion: string;
  calculatedAt: string;
  disclaimerEn: string;
  disclaimerTa: string;
  traditionalInterpretationEn: string | null;
  traditionalInterpretationTa: string | null;
  cached?: boolean;
  isStaleRuleVersion?: boolean;
}

export interface HoroscopeDetailsDocument {
  uid: string;
  rasi: string;
  nakshatra: string;
  pada?: 1 | 2 | 3 | 4 | null;
  lagnam: string;
  gothram: string;
  dosham?: DoshamPreference;
  doshamDetails?: string | null;
  birthDate: string;
  birthTime: string;
  birthPlace: string;
  rasiChart: HoroscopeHouse[];
  navamsamChart: HoroscopeHouse[];
  horoscopeDocUrl: string | null;
  horoscopeDocPath: string | null;
  horoscopeVisibility?: HoroscopeVisibility;
  allowCompatibilityCheck?: boolean;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export interface PaymentReceiptData {
  platformName: string;
  receiptNumber: string;
  matrimonyId: string;
  memberName: string;
  transactionId: string;
  razorpayOrderId: string;
  amountInr: number;
  currency: 'INR';
  paymentDate: string;
  status: PaymentStatus;
}

export interface PaymentDocument {
  paymentId: string;
  orderId: string;
  razorpayOrderId: string;
  uid: string;
  matrimonyId: string | null;
  memberName: string;
  purpose: 'REGISTRATION_FEE';
  amountInr: number;
  amountPaise: number;
  currency: 'INR';
  status: PaymentStatus;
  razorpayPaymentId: string | null;
  razorpaySignatureVerified: boolean;
  webhookVerified: boolean;
  webhookEventId: string | null;
  receiptNumber: string | null;
  receiptStoragePath: string | null;
  receiptData: PaymentReceiptData | null;
  paymentMethod: string | null;
  failureReason: string | null;
  createdAt: FirebaseFirestore.Timestamp | string;
  verifiedAt: FirebaseFirestore.Timestamp | string | null;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export interface AdminDocument {
  uid: string;
  email: string;
  displayName: string;
  adminLevel: AdminLevel;
  active: boolean;
  createdBy: string;
  createdAt: FirebaseFirestore.Timestamp | string;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export interface AuditLogDocument {
  logId: string;
  actorUid: string;
  actorRole: UserRole | 'SYSTEM';
  action: string;
  targetCollection: string;
  targetId: string;
  metadata: Record<string, unknown>;
  createdAt: FirebaseFirestore.Timestamp | string;
}

export interface MemberDiscoveryProfile {
  uid: string;
  matrimonyId: string | null;
  role: 'BRIDE' | 'GROOM';
  gender: Gender;
  fullName: string;
  age: number;
  heightCm: number;
  heightLabel: string;
  religion: string;
  community: string;
  caste: string;
  motherTongue: string;
  maritalStatus: MaritalStatus;
  nativePlace: string;
  nativeDistrict: string;
  nativeState: string;
  currentCity: string;
  qualification: string;
  educationLevel: EducationLevel;
  occupation: string;
  employmentType?: EmploymentType;
  annualSalaryInr: number;
  workLocation: string;
  familyBackground: string;
  familyType?: FamilyType;
  familyStatus?: FamilyStatus;
  familyValues?: FamilyValues;
  rasi: string;
  nakshatra: string;
  lagnam: string;
  dosham?: DoshamPreference;
  hasHoroscopeDoc: boolean;
  mainPhotoUrl: string | null;
  additionalPhotoUrls: string[];
  isVerified: boolean;
  shortlisted?: boolean;
  interestRecorded?: boolean;
  approvedAt: string | null;
  updatedAt: string | null;
}

export interface ContactRequestDocument {
  requestId: string;
  senderUid: string;
  receiverUid: string;
  senderMatrimonyId: string;
  receiverMatrimonyId: string;
  message: string;
  status: ContactRequestStatus;
  revokedReason?: string | null;
  respondedAt: FirebaseFirestore.Timestamp | string | null;
  createdAt: FirebaseFirestore.Timestamp | string;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export interface AuthorizedContactDetails {
  uid: string;
  matrimonyId: string | null;
  fullName: string;
  mobileNumber: string;
  email: string;
  whatsappAllowed: boolean;
  whatsappLink: string | null;
}

export interface NotificationDocument {
  notificationId: string;
  uid: string;
  type: NotificationType;
  titleEn: string;
  titleTa: string;
  bodyEn: string;
  bodyTa: string;
  link: string | null;
  dedupeKey?: string | null;
  read: boolean;
  readAt?: FirebaseFirestore.Timestamp | string | null;
  deleted?: boolean;
  deletedAt?: FirebaseFirestore.Timestamp | string | null;
  createdAt: FirebaseFirestore.Timestamp | string;
}

export interface ReportDocument {
  reportId: string;
  reporterUid: string;
  reportedUid: string;
  reportedMatrimonyId: string;
  reason: ReportReason;
  description: string;
  status: ReportStatus;
  adminNotes: string | null;
  resolvedBy: string | null;
  createdAt: FirebaseFirestore.Timestamp | string;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export type RequestPermissionPolicy = 'APPROVED_MEMBERS' | 'OPPOSITE_GENDER_ONLY' | 'NONE';
export type ProfileVisibilityPolicy = 'APPROVED_MEMBERS' | 'ACCEPTED_ONLY' | 'HIDDEN';
export type PhotoVisibilityPolicy = 'APPROVED_MEMBERS' | 'ACCEPTED_ONLY';

export interface PrivacySettingsDocument {
  uid: string;
  whoCanSendRequests: RequestPermissionPolicy;
  whoCanViewProfile: ProfileVisibilityPolicy;
  showOnlineStatus: boolean;
  showLastSeen: boolean;
  whoCanViewPhotos: PhotoVisibilityPolicy;
  allowChatPhotos: boolean;
  allowWhatsApp: boolean;
  allowPhoneShare: boolean;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export interface MemberPresenceDocument {
  uid: string;
  online: boolean;
  lastSeenAt: FirebaseFirestore.Timestamp | string;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export type ConversationStatus = 'ACTIVE' | 'ENDED' | 'BLOCKED';

export interface ConversationDocument {
  conversationId: string;
  participantUids: [string, string];
  participantMatrimonyIds: Record<string, string | null>;
  participantNames: Record<string, string>;
  participantPhotos?: Record<string, string | null>;
  contactRequestId: string;
  lastMessage: string;
  lastMessageType: 'TEXT' | 'IMAGE' | 'SYSTEM';
  lastMessageAt: FirebaseFirestore.Timestamp | string | null;
  lastMessageSenderUid: string | null;
  unreadCounts: Record<string, number>;
  conversationStatus: ConversationStatus;
  endedBy: string | null;
  endedAt: FirebaseFirestore.Timestamp | string | null;
  blockedBy: string | null;
  createdAt: FirebaseFirestore.Timestamp | string;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export type MessageType = 'TEXT' | 'IMAGE' | 'SYSTEM';
export type MessageDeliveryStatus = 'SENT' | 'DELIVERED' | 'READ';

export interface MessageDocument {
  messageId: string;
  conversationId: string;
  participantUids: [string, string];
  senderUid: string;
  recipientUid: string;
  messageType: MessageType;
  messageText: string;
  attachmentPath: string | null;
  attachmentUrl?: string | null;
  deliveryStatus: MessageDeliveryStatus;
  deliveredAt: FirebaseFirestore.Timestamp | string | null;
  readAt: FirebaseFirestore.Timestamp | string | null;
  deletedForUids?: string[];
  deletedForAll: boolean;
  deletedAt: FirebaseFirestore.Timestamp | string | null;
  createdAt: FirebaseFirestore.Timestamp | string;
}

export type WhatsAppConsentStatus = 'NONE' | 'PENDING' | 'GRANTED' | 'REJECTED' | 'REVOKED';

export interface WhatsAppConsentDocument {
  consentId: string;
  conversationId: string;
  memberUid: string;
  peerUid: string;
  requestedByUid: string;
  consentStatus: WhatsAppConsentStatus;
  consentedAt: FirebaseFirestore.Timestamp | string | null;
  revokedAt: FirebaseFirestore.Timestamp | string | null;
  createdAt: FirebaseFirestore.Timestamp | string;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export type EventCategory =
  | 'MANAMALAI'
  | 'INTRODUCTION_MEETING'
  | 'COMMUNITY_GATHERING'
  | 'MARRIAGE_MEET'
  | 'FAMILY_INTERACTION'
  | 'CULTURAL_EVENT'
  | 'ASSOCIATION_EVENT';

export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'POSTPONED' | 'CANCELLED' | 'COMPLETED';

export interface CommunityEventDocument {
  eventId: string;
  eventName: string;
  eventNameTa?: string | null;
  eventCategory: EventCategory;
  shortDescription?: string | null;
  eventDescription: string;
  eventDescriptionTa?: string | null;
  eventPosterPath: string | null;
  eventPosterUrl: string | null;
  eventDate: string;
  startTime: string;
  endTime: string;
  venue: string;
  city: string;
  address: string;
  googleMapsUrl: string;
  associationName: string;
  organizerName: string;
  organizerContact: string;
  registrationFeeInr: number;
  accompanyingFamilyFeeInr: number;
  allowAccompanyingFamily: boolean;
  maxFamilyMembers: number;
  capacity: number;
  availableSeats: number;
  registrationDeadline: string;
  registrationTerms: string;
  cancellationPolicy: string;
  refundPolicy: string;
  eventStatus: EventStatus;
  publishedAt: FirebaseFirestore.Timestamp | string | null;
  createdBy: string;
  createdAt: FirebaseFirestore.Timestamp | string;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export type EventRegistrationStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'REFUND_PENDING'
  | 'REFUNDED'
  | 'CHECKED_IN';

export type PaymentPurpose = 'MATRIMONY_PROFILE_REGISTRATION' | 'COMMUNITY_EVENT_REGISTRATION';
export type EventRefundStatus = 'NONE' | 'PENDING' | 'PROCESSED' | 'FAILED';

export interface AccompanyingMemberInput {
  name: string;
  relation: string;
}

export interface EventRegistrationDocument {
  registrationId: string;
  eventRegistrationId: string | null;
  eventId: string;
  eventName: string;
  eventDate: string;
  startTime: string;
  eventVenue: string;
  eventCity: string;
  userUid: string;
  matrimonyId: string | null;
  participantType: 'BRIDE' | 'GROOM';
  participantDetails: {
    fullName: string;
    matrimonyId: string | null;
    gender: Gender;
    city: string;
  };
  accompanyingMembers: AccompanyingMemberInput[];
  seatsReserved: number;
  baseFeeInr: number;
  familyFeeInr: number;
  totalAmountInr: number;
  paymentPurpose: 'COMMUNITY_EVENT_REGISTRATION';
  paymentStatus: PaymentStatus;
  paymentId: string | null;
  qrTokenReference: string | null;
  registrationStatus: EventRegistrationStatus;
  registeredAt: FirebaseFirestore.Timestamp | string;
  cancelledAt: FirebaseFirestore.Timestamp | string | null;
  checkedInAt: FirebaseFirestore.Timestamp | string | null;
  checkedInBy: string | null;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export interface EventPaymentDocument {
  paymentId: string;
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  userUid: string;
  matrimonyId: string | null;
  eventId: string;
  registrationId: string;
  paymentPurpose: 'COMMUNITY_EVENT_REGISTRATION';
  amountInr: number;
  amountPaise: number;
  currency: 'INR';
  paymentStatus: PaymentStatus;
  razorpaySignatureVerified: boolean;
  webhookVerified: boolean;
  webhookEventId: string | null;
  receiptNumber: string | null;
  paymentMethod: string | null;
  failureReason: string | null;
  refundStatus: EventRefundStatus;
  refundAmount: number | null;
  refundReference: string | null;
  refundReason: string | null;
  verifiedAt: FirebaseFirestore.Timestamp | string | null;
  createdAt: FirebaseFirestore.Timestamp | string;
  updatedAt: FirebaseFirestore.Timestamp | string;
}

export interface EventCheckInDocument {
  checkInId: string;
  eventId: string;
  registrationId: string;
  eventRegistrationId: string;
  userUid: string;
  matrimonyId: string | null;
  participantType: 'BRIDE' | 'GROOM';
  checkedInBy: string;
  checkedInAt: FirebaseFirestore.Timestamp | string;
}

export interface NotificationPreferencesDocument {
  uid: string;
  inAppEnabled: boolean;
  pushEnabled: boolean;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  eventAnnouncements: boolean;
  messageAlerts: boolean;
  contactAlerts: boolean;
  paymentAlerts: boolean;
  updatedAt: FirebaseFirestore.Timestamp | string;
}
