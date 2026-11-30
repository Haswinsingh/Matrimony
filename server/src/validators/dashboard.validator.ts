import { z } from 'zod';
import { TAMIL_NAKSHATRAS, TAMIL_PLANETS, TAMIL_RASIS } from '../models';

export const updateMyProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100).optional(),
    dateOfBirth: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date of birth')
      .optional(),
    heightCm: z.coerce.number().min(120).max(230).optional(),
    weightKg: z.coerce.number().min(30).max(200).optional(),
    physicalStatus: z.enum(['NORMAL', 'DIFFERENTLY_ABLED']).optional(),
    maritalStatus: z
      .enum(['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'AWAITING_DIVORCE'])
      .optional(),
    religion: z.string().trim().min(2).max(50).optional(),
    caste: z.string().trim().min(2).max(80).optional(),
    subCaste: z.string().trim().max(80).optional(),
    motherTongue: z.string().trim().min(2).max(50).optional(),
    nativePlace: z.string().trim().min(2).max(100).optional(),
    nativeDistrict: z.string().trim().min(2).max(100).optional(),
    currentLocation: z
      .object({
        country: z.string().trim().min(2).max(80).optional(),
        state: z.string().trim().min(2).max(80).optional(),
        district: z.string().trim().max(80).optional(),
        city: z.string().trim().min(2).max(80).optional(),
      })
      .optional(),
    educationLevel: z.string().trim().min(2).max(80).optional(),
    education: z.string().trim().min(2).max(120).optional(),
    college: z.string().trim().max(150).optional(),
    occupation: z.string().trim().min(2).max(120).optional(),
    company: z.string().trim().max(150).optional(),
    annualIncomeInr: z.coerce.number().min(0).max(1000000000).optional(),
    workLocation: z.string().trim().max(120).optional(),
    familyDetails: z
      .object({
        fatherName: z.string().trim().max(100).optional(),
        fatherOccupation: z.string().trim().max(100).optional(),
        motherName: z.string().trim().max(100).optional(),
        motherOccupation: z.string().trim().max(100).optional(),
        brothersCount: z.coerce.number().int().min(0).max(20).optional(),
        sistersCount: z.coerce.number().int().min(0).max(20).optional(),
        familyType: z.enum(['NUCLEAR', 'JOINT']).optional(),
        familyStatus: z.enum(['MIDDLE_CLASS', 'UPPER_MIDDLE', 'AFFLUENT']).optional(),
        familyDescription: z.string().trim().max(1000).optional(),
      })
      .optional(),
    aboutMe: z.string().trim().max(1000).optional(),
  })
  .strict();

export const updateHoroscopeSchema = z
  .object({
    rasi: z.enum(TAMIL_RASIS),
    nakshatra: z.enum(TAMIL_NAKSHATRAS),
    lagnam: z.string().trim().max(80).optional(),
    dosham: z.enum(['NONE', 'SEVVAI', 'RAHU_KETU', 'KALASARPA', 'OTHER']).default('NONE'),
    birthDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Valid birth date is required'),
    birthTime: z.string().trim().min(2).max(40),
    birthPlace: z.string().trim().min(2).max(120),
    planetaryPositions: z
      .array(
        z.object({
          planet: z.enum(TAMIL_PLANETS),
          rasi: z.enum(TAMIL_RASIS),
        }),
      )
      .max(10)
      .optional(),
    isPublic: z.boolean().optional(),
  })
  .strict();

export const updateUserSettingsSchema = z
  .object({
    showPhotosToAll: z.boolean().optional(),
    showHoroscopeToAll: z.boolean().optional(),
    profileVisibility: z.enum(['PUBLIC', 'MEMBERS_ONLY', 'HIDDEN']).optional(),
    contactVisibility: z.enum(['MUTUAL_ACCEPT_ONLY', 'HIDDEN']).optional(),
    discoverableInSearch: z.boolean().optional(),
  })
  .strict();

export const deactivateAccountSchema = z
  .object({
    reason: z.string().trim().max(500).optional(),
  })
  .strict();
