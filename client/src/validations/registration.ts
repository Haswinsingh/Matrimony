import { z } from 'zod';

export const TAMIL_RASIS = [
  'MESHA',
  'RISHABA',
  'MITHUNA',
  'KATAKA',
  'SIMHA',
  'KANNI',
  'THULA',
  'VRISCHIKA',
  'DHANUS',
  'MAKARA',
  'KUMBHA',
  'MEENA',
] as const;

export const TAMIL_NAKSHATRAS = [
  'ASHWINI',
  'BHARANI',
  'KRITHIKA',
  'ROHINI',
  'MRIGASHIRA',
  'THIRUVATHIRAI',
  'PUNARVASU',
  'POOSAM',
  'AYILYAM',
  'MAGAM',
  'POORAM',
  'UTHIRAM',
  'HASTHAM',
  'CHITHIRAI',
  'SWATHI',
  'VISAGAM',
  'ANUSHAM',
  'KETTAI',
  'MOOLAM',
  'POORADAM',
  'UTHIRADAM',
  'THIRUVONAM',
  'AVITTAM',
  'SATHAYAM',
  'POORATTATHI',
  'UTHIRATTATHI',
  'REVATHI',
] as const;

export const step2Schema = z.object({
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  heightCm: z.coerce.number().min(120, 'Min 120 cm').max(230, 'Max 230 cm'),
  weightKg: z.coerce.number().min(30).max(200).optional().or(z.literal('')),
  physicalStatus: z.enum(['NORMAL', 'DIFFERENTLY_ABLED']).default('NORMAL'),
  maritalStatus: z.enum(['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'AWAITING_DIVORCE']),
  religion: z.string().trim().min(2, 'Religion is required'),
  caste: z.string().trim().min(2, 'Caste / community is required'),
  subCaste: z.string().trim().optional(),
  motherTongue: z.string().trim().min(2, 'Mother tongue is required'),
  nativePlace: z.string().trim().min(2, 'Native place is required'),
  nativeDistrict: z.string().trim().min(2, 'Native district is required'),
  country: z.string().trim().min(2, 'Country is required'),
  state: z.string().trim().min(2, 'State is required'),
  district: z.string().trim().optional(),
  city: z.string().trim().min(2, 'City is required'),
});

export const step3Schema = z.object({
  educationLevel: z.string().trim().min(2, 'Education level is required'),
  education: z.string().trim().min(2, 'Qualification is required'),
  college: z.string().trim().optional(),
  occupation: z.string().trim().min(2, 'Occupation is required'),
  company: z.string().trim().optional(),
  annualIncomeInr: z.coerce.number().min(0).default(0),
  workLocation: z.string().trim().optional(),
});

export const step4Schema = z.object({
  fatherName: z.string().trim().optional(),
  fatherOccupation: z.string().trim().min(2, "Father's occupation is required"),
  motherName: z.string().trim().optional(),
  motherOccupation: z.string().trim().min(2, "Mother's occupation is required"),
  brothersCount: z.coerce.number().int().min(0).max(20).default(0),
  sistersCount: z.coerce.number().int().min(0).max(20).default(0),
  familyType: z.enum(['NUCLEAR', 'JOINT']),
  familyStatus: z.enum(['MIDDLE_CLASS', 'UPPER_MIDDLE', 'AFFLUENT']),
  nativeDistrict: z.string().trim().min(2).optional(),
  familyDescription: z.string().trim().max(1000).optional(),
});

export const step5Schema = z.object({
  rasi: z.enum(TAMIL_RASIS),
  nakshatra: z.enum(TAMIL_NAKSHATRAS),
  lagnam: z.string().trim().optional(),
  dosham: z.enum(['NONE', 'SEVVAI', 'RAHU_KETU', 'KALASARPA', 'OTHER']).default('NONE'),
  birthDate: z.string().min(1, 'Birth date is required'),
  birthTime: z.string().trim().min(2, 'Birth time is required'),
  birthPlace: z.string().trim().min(2, 'Birthplace is required'),
});

export const step6Schema = z
  .object({
    ageMin: z.coerce.number().int().min(18).max(90),
    ageMax: z.coerce.number().int().min(18).max(90),
    heightMin: z.coerce.number().int().min(120).max(230),
    heightMax: z.coerce.number().int().min(120).max(230),
    maritalStatus: z.enum(['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'AWAITING_DIVORCE']),
    religionsText: z.string().trim(),
    castesText: z.string().trim(),
    motherTonguesText: z.string().trim(),
    educationsText: z.string().trim(),
    occupationsText: z.string().trim(),
    minAnnualIncomeInr: z.coerce.number().min(0).default(0),
    locationsText: z.string().trim(),
    doshamPreference: z.enum(['ANY', 'YES', 'NO']).default('ANY'),
  })
  .refine((v) => v.ageMax >= v.ageMin, {
    message: 'Max age must be >= Min age',
    path: ['ageMax'],
  })
  .refine((v) => v.heightMax >= v.heightMin, {
    message: 'Max height must be >= Min height',
    path: ['heightMax'],
  });
