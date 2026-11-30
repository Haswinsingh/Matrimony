import { z } from 'zod';
import { TAMIL_NAKSHATRAS, TAMIL_RASIS } from '../models';

export const step2PersonalSchema = z.object({
  dateOfBirth: z.string().refine((val) => !Number.isNaN(Date.parse(val)), 'Valid date of birth is required'),
  heightCm: z.coerce.number().min(120).max(230),
  weightKg: z.coerce.number().min(30).max(200).optional(),
  physicalStatus: z.enum(['NORMAL', 'DIFFERENTLY_ABLED']).optional().default('NORMAL'),
  maritalStatus: z.enum(['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'AWAITING_DIVORCE']),
  religion: z.string().trim().min(2).max(50),
  caste: z.string().trim().min(2).max(80),
  subCaste: z.string().trim().max(80).optional(),
  motherTongue: z.string().trim().min(2).max(50).default('Tamil'),
  nativePlace: z.string().trim().min(2).max(100),
  nativeDistrict: z.string().trim().min(2).max(100),
  country: z.string().trim().min(2).max(80).default('India'),
  state: z.string().trim().min(2).max(80),
  district: z.string().trim().max(80).optional(),
  city: z.string().trim().min(2).max(80),
});

export const step3EducationCareerSchema = z.object({
  educationLevel: z.string().trim().min(2).max(80),
  education: z.string().trim().min(2).max(120),
  college: z.string().trim().max(150).optional(),
  occupation: z.string().trim().min(2).max(120),
  company: z.string().trim().max(150).optional(),
  annualIncomeInr: z.coerce.number().min(0).max(1000000000).default(0),
  workLocation: z.string().trim().max(120).optional(),
});

export const step4FamilySchema = z.object({
  fatherName: z.string().trim().max(100).optional(),
  fatherOccupation: z.string().trim().min(2).max(100),
  motherName: z.string().trim().max(100).optional(),
  motherOccupation: z.string().trim().min(2).max(100),
  brothersCount: z.coerce.number().int().min(0).max(20).default(0),
  sistersCount: z.coerce.number().int().min(0).max(20).default(0),
  familyType: z.enum(['NUCLEAR', 'JOINT']),
  familyStatus: z.enum(['MIDDLE_CLASS', 'UPPER_MIDDLE', 'AFFLUENT']),
  nativeDistrict: z.string().trim().min(2).max(100).optional(),
  familyDescription: z.string().trim().max(1000).optional(),
});

export const step5HoroscopeSchema = z.object({
  rasi: z.enum(TAMIL_RASIS),
  nakshatra: z.enum(TAMIL_NAKSHATRAS),
  lagnam: z.string().trim().max(80).optional(),
  dosham: z.enum(['NONE', 'SEVVAI', 'RAHU_KETU', 'KALASARPA', 'OTHER']).default('NONE'),
  birthDate: z.string().refine((val) => !Number.isNaN(Date.parse(val)), 'Valid birth date is required'),
  birthTime: z.string().trim().min(2).max(40),
  birthPlace: z.string().trim().min(2).max(120),
});

export const step6PreferencesSchema = z.object({
  ageRange: z
    .object({
      min: z.coerce.number().int().min(18).max(90),
      max: z.coerce.number().int().min(18).max(90),
    })
    .refine((v) => v.max >= v.min, 'Maximum age must be >= minimum age'),
  heightRangeCm: z
    .object({
      min: z.coerce.number().int().min(120).max(230),
      max: z.coerce.number().int().min(120).max(230),
    })
    .refine((v) => v.max >= v.min, 'Maximum height must be >= minimum height'),
  maritalStatuses: z
    .array(z.enum(['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'AWAITING_DIVORCE']))
    .min(1)
    .default(['NEVER_MARRIED']),
  religions: z.array(z.string().trim()).default([]),
  castes: z.array(z.string().trim()).default([]),
  motherTongues: z.array(z.string().trim()).default(['Tamil']),
  educations: z.array(z.string().trim()).default([]),
  occupations: z.array(z.string().trim()).default([]),
  minAnnualIncomeInr: z.coerce.number().min(0).default(0),
  locations: z.array(z.string().trim()).default([]),
  doshamPreference: z.enum(['ANY', 'YES', 'NO']).default('ANY'),
});

export const saveProgressSchema = z.discriminatedUnion('step', [
  z.object({ step: z.literal(2), data: step2PersonalSchema }),
  z.object({ step: z.literal(3), data: step3EducationCareerSchema }),
  z.object({ step: z.literal(4), data: step4FamilySchema }),
  z.object({ step: z.literal(5), data: step5HoroscopeSchema }),
  z.object({ step: z.literal(6), data: step6PreferencesSchema }),
]);

export const reorderPhotosSchema = z.object({
  publicIds: z.array(z.string().min(1)).min(1).max(5),
});

export const submitRegistrationSchema = z.object({
  acceptTerms: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the Terms & Conditions and Privacy Policy' }),
  }),
});
