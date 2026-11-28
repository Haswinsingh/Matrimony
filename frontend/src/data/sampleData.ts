import type { PublicProfileDocument } from '@shared/types/domain';

/**
 * SAMPLE PREVIEW DATA ONLY
 * Strictly used for Phase 2 UI layout & visual testing before live Firestore integration (Phase 3).
 * Contains NO real user PII (no phone numbers, emails, or addresses).
 */

export type SampleProfileCardData = Pick<
  PublicProfileDocument,
  | 'uid'
  | 'matrimonyId'
  | 'role'
  | 'gender'
  | 'status'
  | 'isVerified'
  | 'fullName'
  | 'age'
  | 'heightCm'
  | 'heightLabel'
  | 'community'
  | 'caste'
  | 'maritalStatus'
  | 'nativeDistrict'
  | 'workLocation'
  | 'qualification'
  | 'occupation'
  | 'annualSalaryInr'
  | 'rasi'
  | 'nakshatra'
  | 'lagnam'
> & {
  compatibilityScore?: number;
  isSamplePreview: true;
};

export const SAMPLE_PROFILES: SampleProfileCardData[] = [
  {
    uid: 'sample-bride-1',
    matrimonyId: 'TM-SAMPLE-101',
    role: 'BRIDE',
    gender: 'FEMALE',
    status: 'APPROVED',
    isVerified: true,
    fullName: 'Kaviya S. (Sample)',
    age: 26,
    heightCm: 162,
    heightLabel: `5'4" (162 cm)`,
    community: 'Tamil',
    caste: 'Vellalar',
    maritalStatus: 'NEVER_MARRIED',
    nativeDistrict: 'Coimbatore',
    workLocation: 'Chennai',
    qualification: 'M.E. Computer Science',
    occupation: 'Senior Software Engineer',
    annualSalaryInr: 1600000,
    rasi: 'Rishabam',
    nakshatra: 'Rohini',
    lagnam: 'Simmam',
    compatibilityScore: 89,
    isSamplePreview: true,
  },
  {
    uid: 'sample-bride-2',
    matrimonyId: 'TM-SAMPLE-102',
    role: 'BRIDE',
    gender: 'FEMALE',
    status: 'APPROVED',
    isVerified: true,
    fullName: 'Nandhini R. (Sample)',
    age: 25,
    heightCm: 158,
    heightLabel: `5'2" (158 cm)`,
    community: 'Tamil',
    caste: 'Nadar',
    maritalStatus: 'NEVER_MARRIED',
    nativeDistrict: 'Madurai',
    workLocation: 'Madurai',
    qualification: 'MBBS, MD',
    occupation: 'Resident Physician',
    annualSalaryInr: 1450000,
    rasi: 'Kadagam',
    nakshatra: 'Poosam',
    lagnam: 'Thulam',
    compatibilityScore: 84,
    isSamplePreview: true,
  },
  {
    uid: 'sample-bride-3',
    matrimonyId: 'TM-SAMPLE-103',
    role: 'BRIDE',
    gender: 'FEMALE',
    status: 'APPROVED',
    isVerified: true,
    fullName: 'Divya M. (Sample)',
    age: 27,
    heightCm: 165,
    heightLabel: `5'5" (165 cm)`,
    community: 'Tamil',
    caste: 'Mudaliar',
    maritalStatus: 'NEVER_MARRIED',
    nativeDistrict: 'Tiruchirappalli',
    workLocation: 'Bengaluru',
    qualification: 'MBA Finance',
    occupation: 'Product Analyst',
    annualSalaryInr: 1350000,
    rasi: 'Kanni',
    nakshatra: 'Hastham',
    lagnam: 'Dhanusu',
    compatibilityScore: 78,
    isSamplePreview: true,
  },
  {
    uid: 'sample-groom-1',
    matrimonyId: 'TM-SAMPLE-201',
    role: 'GROOM',
    gender: 'MALE',
    status: 'APPROVED',
    isVerified: true,
    fullName: 'Aravind K. (Sample)',
    age: 29,
    heightCm: 178,
    heightLabel: `5'10" (178 cm)`,
    community: 'Tamil',
    caste: 'Gounder',
    maritalStatus: 'NEVER_MARRIED',
    nativeDistrict: 'Erode',
    workLocation: 'Chennai',
    qualification: 'B.Tech, MBA',
    occupation: 'Engineering Lead',
    annualSalaryInr: 2400000,
    rasi: 'Simmam',
    nakshatra: 'Magam',
    lagnam: 'Viruchigam',
    compatibilityScore: 91,
    isSamplePreview: true,
  },
  {
    uid: 'sample-groom-2',
    matrimonyId: 'TM-SAMPLE-202',
    role: 'GROOM',
    gender: 'MALE',
    status: 'APPROVED',
    isVerified: true,
    fullName: 'Karthik V. (Sample)',
    age: 30,
    heightCm: 175,
    heightLabel: `5'9" (175 cm)`,
    community: 'Tamil',
    caste: 'Chettiar',
    maritalStatus: 'NEVER_MARRIED',
    nativeDistrict: 'Thanjavur',
    workLocation: 'Coimbatore',
    qualification: 'Chartered Accountant (CA)',
    occupation: 'Chartered Accountant',
    annualSalaryInr: 2100000,
    rasi: 'Thulam',
    nakshatra: 'Swathi',
    lagnam: 'Magaram',
    compatibilityScore: 86,
    isSamplePreview: true,
  },
  {
    uid: 'sample-groom-3',
    matrimonyId: 'TM-SAMPLE-203',
    role: 'GROOM',
    gender: 'MALE',
    status: 'APPROVED',
    isVerified: true,
    fullName: 'Praveen P. (Sample)',
    age: 28,
    heightCm: 173,
    heightLabel: `5'8" (173 cm)`,
    community: 'Tamil',
    caste: 'Vanniyar',
    maritalStatus: 'NEVER_MARRIED',
    nativeDistrict: 'Salem',
    workLocation: 'Salem',
    qualification: 'M.S. Mechanical',
    occupation: 'Operations Manager',
    annualSalaryInr: 1500000,
    rasi: 'Dhanusu',
    nakshatra: 'Moolam',
    lagnam: 'Mesham',
    compatibilityScore: 82,
    isSamplePreview: true,
  },
];

export const SAMPLE_TESTIMONIALS = [
  {
    id: 'sample-story-1',
    couple: 'Senthil & Priya (Sample Story)',
    city: 'Madurai • Chennai',
    quoteEn:
      'Having both the Rasi/Navamsam chart and verified family details in one dignified Tamil interface made our family discussions effortless.',
    quoteTa:
      'ராசி மற்றும் நவாம்சக் கட்டங்களுடன் குடும்ப விவரங்கள் ஒரே இடத்தில் பாதுகாப்பாக இருந்தது எங்கள் குடும்பப் பேச்சுவார்த்தையை எளிதாக்கியது.',
  },
  {
    id: 'sample-story-2',
    couple: 'Vikram & Anitha (Sample Story)',
    city: 'Coimbatore • Bengaluru',
    quoteEn:
      'We appreciated that phone numbers stayed private until both families accepted the contact request, and the ₹100 fee was completely transparent.',
    quoteTa:
      'இரு குடும்பங்களும் ஒப்புக்கொண்ட பின்னரே தொலைபேசி எண் பகிரப்பட்டது; ₹100 கட்டணமும் மிகத் தெளிவாக இருந்தது.',
  },
];

export const SAMPLE_ADMIN_METRICS = {
  totalRegistrations: 1248,
  brideCount: 642,
  groomCount: 606,
  pendingApprovals: 34,
  approvedProfiles: 1140,
  rejectedProfiles: 41,
  revenueInr: 121400,
  openComplaints: 3,
  isSamplePreview: true,
};

export const SAMPLE_ADMIN_PENDING_QUEUE = [
  {
    uid: 'sample-pending-1',
    matrimonyId: 'TM-SAMPLE-301',
    fullName: 'Meenakshi T. (Sample)',
    role: 'BRIDE' as const,
    nativeDistrict: 'Madurai',
    paymentStatus: 'PAID' as const,
    submittedAt: '2026-11-27 18:10',
  },
  {
    uid: 'sample-pending-2',
    matrimonyId: 'TM-SAMPLE-302',
    fullName: 'Surya N. (Sample)',
    role: 'GROOM' as const,
    nativeDistrict: 'Tirunelveli',
    paymentStatus: 'PAID' as const,
    submittedAt: '2026-11-28 07:45',
  },
];

export const SAMPLE_ADMIN_PAYMENTS = [
  {
    orderId: 'order_SAMPLE_001',
    matrimonyId: 'TM-SAMPLE-301',
    memberName: 'Meenakshi T. (Sample)',
    amountInr: 100,
    status: 'CAPTURED',
    receiptNumber: 'RCPT-SAMPLE-301',
    date: '2026-11-27',
  },
  {
    orderId: 'order_SAMPLE_002',
    matrimonyId: 'TM-SAMPLE-302',
    memberName: 'Surya N. (Sample)',
    amountInr: 100,
    status: 'CAPTURED',
    receiptNumber: 'RCPT-SAMPLE-302',
    date: '2026-11-28',
  },
];
