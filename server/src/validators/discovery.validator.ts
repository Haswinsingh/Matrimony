import { z } from 'zod';
import { TAMIL_NAKSHATRAS, TAMIL_RASIS } from '../models';

export const searchQuerySchema = z.object({
  gender: z.enum(['MALE', 'FEMALE']).optional(),
  ageMin: z.coerce.number().int().min(18).max(90).optional(),
  ageMax: z.coerce.number().int().min(18).max(90).optional(),
  heightMin: z.coerce.number().int().min(120).max(230).optional(),
  heightMax: z.coerce.number().int().min(120).max(230).optional(),
  religion: z.string().trim().max(50).optional(),
  caste: z.string().trim().max(80).optional(),
  motherTongue: z.string().trim().max(50).optional(),
  maritalStatus: z
    .enum(['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'AWAITING_DIVORCE'])
    .optional(),
  education: z.string().trim().max(80).optional(),
  occupation: z.string().trim().max(80).optional(),
  minIncome: z.coerce.number().min(0).optional(),
  country: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  district: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  rasi: z.enum(TAMIL_RASIS).optional(),
  nakshatra: z.enum(TAMIL_NAKSHATRAS).optional(),
  dosham: z.enum(['NONE', 'SEVVAI', 'RAHU_KETU', 'KALASARPA', 'OTHER']).optional(),
  sort: z.enum(['newest', 'age_asc', 'age_desc', 'income_desc']).optional(),
  page: z.coerce.number().int().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(24).optional(),
});

export const targetUserBodySchema = z
  .object({
    targetUserId: z.string().trim().min(1, 'targetUserId is required'),
  })
  .strict();

export const sendInterestBodySchema = z
  .object({
    receiverId: z.string().trim().min(1, 'receiverId is required'),
    message: z.string().trim().max(300).optional(),
  })
  .strict();

export const respondInterestBodySchema = z
  .object({
    decision: z.enum(['ACCEPTED', 'REJECTED']),
  })
  .strict();

export const reportBodySchema = z
  .object({
    reportedUserId: z.string().trim().min(1, 'reportedUserId is required'),
    reason: z.enum([
      'FAKE_PROFILE',
      'INAPPROPRIATE_CONTENT',
      'HARASSMENT',
      'SCAM_OR_SOLICITATION',
      'OTHER',
    ]),
    details: z.string().trim().max(1000).optional(),
  })
  .strict();
