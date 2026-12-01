import { NextFunction, Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/errorHandler';
import { User } from '../models';
import {
  changeUserPassword,
  loginUser,
  logoutAllSessions,
  logoutSession,
  refreshUserSession,
  registerUser,
  requestPasswordReset,
  resendVerificationOtp,
  resetPasswordWithOtp,
  verifyUserEmailOtp,
  verifyUserMobileOtp,
} from '../services/auth.service';
import {
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  setAuthCookies,
} from '../services/token.service';
import { sendSuccess } from '../utils/apiResponse';
import { toSafeUserDTO } from '../utils/dto';

export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await registerUser(req.body);
    const csrfToken = setAuthCookies(res, result.refreshToken);
    sendSuccess(res, 201, 'Registration successful. Please verify your email and mobile.', {
      user: result.user,
      accessToken: result.accessToken,
      csrfToken,
    });
  } catch (error) {
    next(error);
  }
}

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await loginUser(req.body);
    const csrfToken = setAuthCookies(res, result.refreshToken);
    sendSuccess(res, 200, 'Login successful', {
      user: result.user,
      accessToken: result.accessToken,
      csrfToken,
    });
  } catch (error) {
    next(error);
  }
}

export async function loginMaleController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await loginUser({
      identifier: req.body.identifier,
      password: req.body.password,
      portalGender: 'MALE',
    });
    const csrfToken = setAuthCookies(res, result.refreshToken);
    sendSuccess(res, 200, 'Male portal login successful', {
      user: result.user,
      accessToken: result.accessToken,
      csrfToken,
    });
  } catch (error) {
    next(error);
  }
}

export async function loginFemaleController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await loginUser({
      identifier: req.body.identifier,
      password: req.body.password,
      portalGender: 'FEMALE',
    });
    const csrfToken = setAuthCookies(res, result.refreshToken);
    sendSuccess(res, 200, 'Female portal login successful', {
      user: result.user,
      accessToken: result.accessToken,
      csrfToken,
    });
  } catch (error) {
    next(error);
  }
}

export async function refreshController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const result = await refreshUserSession(rawToken);
    const csrfToken = setAuthCookies(res, result.refreshToken);
    sendSuccess(res, 200, 'Session refreshed', {
      user: result.user,
      accessToken: result.accessToken,
      csrfToken,
    });
  } catch (error) {
    clearAuthCookies(res);
    next(error);
  }
}

export async function logoutController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await logoutSession(rawToken);
    clearAuthCookies(res);
    sendSuccess(res, 200, 'Logged out successfully');
  } catch (error) {
    next(error);
  }
}

export async function logoutAllController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    await logoutAllSessions(req.user.id);
    clearAuthCookies(res);
    sendSuccess(res, 200, 'Logged out from all devices');
  } catch (error) {
    next(error);
  }
}

export async function verifyEmailController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const user = await verifyUserEmailOtp(req.user.id, req.body.otp);
    sendSuccess(res, 200, 'Email verified successfully', { user });
  } catch (error) {
    next(error);
  }
}

export async function verifyMobileController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const user = await verifyUserMobileOtp(req.user.id, req.body.otp);
    sendSuccess(res, 200, 'Mobile number verified successfully', { user });
  } catch (error) {
    next(error);
  }
}

export async function resendOtpController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    await resendVerificationOtp(req.user.id, req.body.purpose);
    sendSuccess(res, 200, 'Verification code sent');
  } catch (error) {
    next(error);
  }
}

export async function forgotPasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await requestPasswordReset(req.body.identifier, req.body.channel);
    sendSuccess(
      res,
      200,
      'If an account matches that identifier, a password reset code has been sent.',
    );
  } catch (error) {
    next(error);
  }
}

export async function resetPasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await resetPasswordWithOtp(req.body);
    clearAuthCookies(res);
    sendSuccess(res, 200, 'Password reset successful. Please log in with your new password.');
  } catch (error) {
    next(error);
  }
}

export async function changePasswordController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    await changeUserPassword(req.user.id, req.body.currentPassword, req.body.newPassword);
    clearAuthCookies(res);
    sendSuccess(res, 200, 'Password changed successfully. Please log in again.');
  } catch (error) {
    next(error);
  }
}

export async function meController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const user = await User.findById(req.user.id);
    if (!user) throw new AppError('User not found', 404);
    sendSuccess(res, 200, 'Authenticated user profile', { user: toSafeUserDTO(user) });
  } catch (error) {
    next(error);
  }
}
