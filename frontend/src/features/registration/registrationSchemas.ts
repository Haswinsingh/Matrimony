import { z } from 'zod';

export function calculateAgeFromDob(dobStr: string): number {
  if (!dobStr) return 0;
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

export const step1PersonalSchema = z.object({
  memberRole: z.enum(['BRIDE', 'GROOM']),
  fullName: z.string().min(2, 'Full name is required (min 2 characters)'),
  gender: z.enum(['FEMALE', 'MALE']),
  dob: z.string().refine((val) => calculateAgeFromDob(val) >= 18, {
    message: 'Member must be at least 18 years old',
  }),
  heightCm: z.coerce.number().min(140).max(210),
  religion: z.string().min(2, 'Religion is required'),
  community: z.string().min(2, 'Community is required'),
  caste: z.string().min(1, 'Caste is required'),
  maritalStatus: z.enum(['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'AWAITING_DIVORCE']),
  nativePlace: z.string().min(2, 'Native place is required'),
  nativeDistrict: z.string().min(2, 'Native district is required'),
  currentLocation: z.string().min(2, 'Current location is required'),
  mobileNumber: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  email: z.string().email('Enter a valid email address'),
});

export const step2CareerSchema = z.object({
  qualification: z.string().min(2, 'Qualification is required'),
  educationLevel: z.enum([
    'DIPLOMA',
    'BACHELORS',
    'MASTERS',
    'DOCTORATE',
    'PROFESSIONAL',
    'OTHER',
  ]),
  institution: z.string().min(2, 'Institution name is required'),
  occupation: z.string().min(2, 'Occupation is required'),
  company: z.string().min(2, 'Company / Organization is required'),
  monthlySalaryInr: z.coerce.number().min(0, 'Monthly salary cannot be negative'),
  annualSalaryInr: z.coerce.number().min(0, 'Annual salary cannot be negative'),
  workLocation: z.string().min(2, 'Work location is required'),
});

export const step3FamilySchema = z.object({
  fatherName: z.string().min(2, "Father's name is required"),
  fatherOccupation: z.string().min(2, "Father's occupation is required"),
  motherName: z.string().min(2, "Mother's name is required"),
  motherOccupation: z.string().min(2, "Mother's occupation is required"),
  brothersCount: z.coerce.number().min(0).max(15),
  brothersMarried: z.coerce.number().min(0).max(15),
  sistersCount: z.coerce.number().min(0).max(15),
  sistersMarried: z.coerce.number().min(0).max(15),
  familyBackground: z.string().min(3, 'Family background is required'),
  familyAddress: z.string().min(5, 'Family address is required (kept private)'),
  familyIncomeInr: z.coerce.number().min(0).optional(),
});

export const step4HoroscopeSchema = z.object({
  rasi: z.string().min(2, 'Rasi is required'),
  nakshatra: z.string().min(2, 'Nakshatra is required'),
  lagnam: z.string().min(2, 'Lagnam is required'),
  gothram: z.string().min(1, 'Gothram is required (or specify None/Unknown)'),
  birthDate: z.string().min(4, 'Birth date is required'),
  birthTime: z.string().min(2, 'Exact birth time is required'),
  birthPlace: z.string().min(2, 'Birthplace is required'),
});

export const step6PreferencesSchema = z.object({
  ageMin: z.coerce.number().min(18).max(70),
  ageMax: z.coerce.number().min(18).max(75),
  heightMinCm: z.coerce.number().min(140).max(210),
  heightMaxCm: z.coerce.number().min(140).max(210),
  preferredEducation: z.string().min(2, 'Preferred education is required'),
  preferredOccupation: z.string().min(2, 'Preferred occupation is required'),
  minAnnualSalaryInr: z.coerce.number().min(0),
  preferredLocation: z.string().min(2, 'Preferred location is required'),
  preferredRasi: z.string().optional(),
  preferredNakshatra: z.string().optional(),
  familyPreferences: z.string().min(3, 'Please specify family expectations'),
});

export type Step1Values = z.infer<typeof step1PersonalSchema>;
export type Step2Values = z.infer<typeof step2CareerSchema>;
export type Step3Values = z.infer<typeof step3FamilySchema>;
export type Step4Values = z.infer<typeof step4HoroscopeSchema>;
export type Step6Values = z.infer<typeof step6PreferencesSchema>;
