import { Router } from 'express';
import {
  changePasswordController,
  forgotPasswordController,
  loginController,
  loginFemaleController,
  loginMaleController,
  logoutAllController,
  logoutController,
  meController,
  refreshController,
  registerController,
  resendOtpController,
  resetPasswordController,
  verifyEmailController,
  verifyMobileController,
} from '../controllers/auth.controller';
import { authenticate, verifyCsrf } from '../middleware/auth.middleware';
import { loginLimiter, otpLimiter, registerLimiter } from '../middleware/rateLimiters';
import { validateBody } from '../middleware/validate.middleware';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendOtpSchema,
  resetPasswordSchema,
  verifyOtpSchema,
} from '../validators/auth.validator';

const router = Router();

router.post('/register', registerLimiter, validateBody(registerSchema), registerController);
router.post('/login', loginLimiter, validateBody(loginSchema), loginController);
router.post('/login/male', loginLimiter, validateBody(loginSchema), loginMaleController);
router.post('/login/female', loginLimiter, validateBody(loginSchema), loginFemaleController);
router.post('/refresh', verifyCsrf, refreshController);
router.post('/logout', verifyCsrf, logoutController);
router.post('/logout-all', authenticate, verifyCsrf, logoutAllController);

router.post('/verify-email', authenticate, otpLimiter, validateBody(verifyOtpSchema), verifyEmailController);
router.post('/verify-mobile', authenticate, otpLimiter, validateBody(verifyOtpSchema), verifyMobileController);
router.post('/resend-otp', authenticate, otpLimiter, validateBody(resendOtpSchema), resendOtpController);

router.post('/forgot-password', otpLimiter, validateBody(forgotPasswordSchema), forgotPasswordController);
router.post('/reset-password', otpLimiter, validateBody(resetPasswordSchema), resetPasswordController);
router.post('/change-password', authenticate, validateBody(changePasswordSchema), changePasswordController);

router.get('/me', authenticate, meController);

export default router;
