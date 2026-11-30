import { z } from 'zod';

const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Must contain an uppercase letter')
  .regex(/[a-z]/, 'Must contain a lowercase letter')
  .regex(/\d/, 'Must contain a number')
  .regex(/[^A-Za-z0-9]/, 'Must contain a special character');

export const registerFormSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required'),
    email: z.string().trim().email('Valid email is required'),
    mobile: z.string().trim().regex(/^\+?[1-9]\d{7,14}$/, 'Valid mobile number is required'),
    password: strongPassword,
    confirmPassword: z.string(),
    gender: z.enum(['MALE', 'FEMALE']),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginFormSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or mobile number is required'),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordFormSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or mobile number is required'),
  channel: z.enum(['EMAIL', 'MOBILE']),
});

export const resetPasswordFormSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or mobile number is required'),
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter 6-digit OTP'),
  newPassword: strongPassword,
});

export const otpFormSchema = z.object({
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter 6-digit OTP'),
});

export type RegisterFormValues = z.infer<typeof registerFormSchema>;
export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordFormSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordFormSchema>;
export type OtpFormValues = z.infer<typeof otpFormSchema>;
