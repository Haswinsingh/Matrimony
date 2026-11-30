import { z } from 'zod';

export const createOrderSchema = z
  .object({
    tier: z.enum(['FREE', 'BASIC', 'PREMIUM', 'PREMIUM_PLUS']),
    actionType: z.enum(['NEW', 'RENEWAL', 'UPGRADE', 'DOWNGRADE']).optional().default('NEW'),
  })
  .strict();

export const verifyPaymentSchema = z
  .object({
    razorpayOrderId: z.string().trim().min(5),
    razorpayPaymentId: z.string().trim().min(5),
    razorpaySignature: z.string().trim().min(10),
  })
  .strict();

export const requestRefundSchema = z
  .object({
    paymentId: z.string().trim().min(1),
    reason: z.string().trim().min(5, 'Refund reason is required').max(500),
  })
  .strict();

export const adminUpdatePlanSchema = z
  .object({
    name: z.string().trim().min(2).max(50).optional(),
    description: z.string().trim().min(2).max(300).optional(),
    priceInr: z.coerce.number().min(0).max(500000).optional(),
    durationDays: z.coerce.number().int().min(0).max(3650).optional(),
    interactionLimit: z.coerce.number().int().min(-1).optional(),
    features: z.array(z.string().trim()).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const adminReviewRefundSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED', 'PROCESSED']),
    resolutionNotes: z.string().trim().min(3).max(500),
  })
  .strict();
