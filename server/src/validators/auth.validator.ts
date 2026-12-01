import { z } from 'zod';

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must not exceed 72 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/\d/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
  mobile: z
    .string()
    .trim()
    .regex(/^\+?[1-9]\d{7,14}$/, 'Please provide a valid mobile number (e.g. +919876543210)'),
  password: strongPasswordSchema,
  gender: z.enum(['MALE', 'FEMALE']),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or mobile number is required'),
  password: z.string().min(1, 'Password is required').max(72),
  portalGender: z.enum(['MALE', 'FEMALE']).optional(),
});

export const verifyOtpSchema = z.object({
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});

export const resendOtpSchema = z.object({
  purpose: z.enum(['EMAIL_VERIFY', 'MOBILE_VERIFY']),
});

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or mobile number is required'),
  channel: z.enum(['EMAIL', 'MOBILE']).default('EMAIL'),
});

export const resetPasswordSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or mobile number is required'),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  newPassword: strongPasswordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(72),
  newPassword: strongPasswordSchema,
});
