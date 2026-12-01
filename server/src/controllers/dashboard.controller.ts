import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/errorHandler';
import {
  getMemberDashboardSummary,
  getMyHoroscope,
  getMyPreferences,
  getMyProfile,
  getUserSettings,
  requestAccountDeactivation,
  updateMyHoroscope,
  updateMyPreferences,
  updateMyProfile,
  updateUserSettings,
} from '../services/dashboard.service';
import { clearAuthCookies } from '../services/token.service';
import { sendSuccess } from '../utils/apiResponse';

export async function getMyProfileController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const profile = await getMyProfile(req.user.id);
    sendSuccess(res, 200, 'Profile fetched', profile);
  } catch (error) {
    next(error);
  }
}

export async function updateMyProfileController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const profile = await updateMyProfile(req.user.id, req.body);
    sendSuccess(res, 200, 'Profile updated successfully', profile);
  } catch (error) {
    next(error);
  }
}

export async function getMyPreferencesController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const preferences = await getMyPreferences(req.user.id);
    sendSuccess(res, 200, 'Partner preferences fetched', preferences);
  } catch (error) {
    next(error);
  }
}

export async function updateMyPreferencesController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const preferences = await updateMyPreferences(req.user.id, req.body);
    sendSuccess(res, 200, 'Partner preferences updated', preferences);
  } catch (error) {
    next(error);
  }
}

export async function getMyHoroscopeController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const horoscope = await getMyHoroscope(req.user.id);
    sendSuccess(res, 200, 'Horoscope fetched', horoscope);
  } catch (error) {
    next(error);
  }
}

export async function updateMyHoroscopeController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const horoscope = await updateMyHoroscope(req.user.id, req.body);
    sendSuccess(res, 200, 'Horoscope updated', horoscope);
  } catch (error) {
    next(error);
  }
}

export async function getUserSettingsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const settings = await getUserSettings(req.user.id);
    sendSuccess(res, 200, 'Account settings fetched', settings);
  } catch (error) {
    next(error);
  }
}

export async function updateUserSettingsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const settings = await updateUserSettings(req.user.id, req.body);
    sendSuccess(res, 200, 'Privacy settings updated', settings);
  } catch (error) {
    next(error);
  }
}

export async function getDashboardSummaryController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const data = await getMemberDashboardSummary(req.user.id);
    sendSuccess(res, 200, 'Dashboard summary fetched', data);
  } catch (error) {
    next(error);
  }
}

export async function getMaleDashboardController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const data = await getMemberDashboardSummary(req.user.id, 'MALE');
    sendSuccess(res, 200, 'Male dashboard summary fetched', data);
  } catch (error) {
    next(error);
  }
}

export async function getFemaleDashboardController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const data = await getMemberDashboardSummary(req.user.id, 'FEMALE');
    sendSuccess(res, 200, 'Female dashboard summary fetched', data);
  } catch (error) {
    next(error);
  }
}

export async function deactivateAccountController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    await requestAccountDeactivation(req.user.id, req.body.reason);
    clearAuthCookies(res);
    sendSuccess(res, 200, 'Account deactivation requested and sessions revoked');
  } catch (error) {
    next(error);
  }
}
