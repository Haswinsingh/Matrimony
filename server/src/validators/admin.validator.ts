import { z } from 'zod';

export const processApprovalSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED', 'CORRECTION_REQUESTED']),
    reason: z.string().trim().max(500).optional(),
    internalNote: z.string().trim().max(1000).optional(),
  })
  .strict();

export const memberStatusActionSchema = z
  .object({
    action: z.enum(['SUSPEND', 'RESTORE']),
    reason: z.string().trim().min(3, 'Reason is required').max(500),
  })
  .strict();

export const verifyProfileSchema = z
  .object({
    evidence: z.string().trim().min(3, 'Verification evidence note is required').max(500),
    internalNote: z.string().trim().max(1000).optional(),
  })
  .strict();

export const resolveReportSchema = z
  .object({
    status: z.enum(['REVIEWED', 'DISMISSED', 'ACTION_TAKEN']),
    resolutionNotes: z.string().trim().min(3, 'Resolution notes are required').max(1000),
  })
  .strict();

export const createAdministratorSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    email: z.string().trim().toLowerCase().email(),
    mobile: z.string().trim().regex(/^\+?[1-9]\d{7,14}$/),
    password: z
      .string()
      .min(8)
      .max(72)
      .regex(/[A-Z]/)
      .regex(/[a-z]/)
      .regex(/\d/)
      .regex(/[^A-Za-z0-9]/),
    gender: z.enum(['MALE', 'FEMALE']),
    adminPermissions: z.array(z.string().trim()).optional(),
  })
  .strict();

export const updateAdministratorSchema = z
  .object({
    isActive: z.boolean().optional(),
    adminPermissions: z.array(z.string().trim()).optional(),
  })
  .strict();
