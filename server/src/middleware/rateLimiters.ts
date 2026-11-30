import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

const isTest = env.NODE_ENV === 'test';

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 500 : 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.',
  },
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isTest ? 500 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many registration attempts from this IP. Please try again later.',
  },
});

export const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 500 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many OTP requests. Please wait before trying again.',
  },
});

export const searchLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: isTest ? 500 : 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many search requests. Please slow down.',
  },
});

export const interactionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 500 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many interaction requests. Please try again later.',
  },
});
