import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/errorHandler';
import {
  getHoroscopeCompatibilityReport,
  getMyHoroscopeChart,
} from '../services/horoscope.service';
import { sendSuccess } from '../utils/apiResponse';

export async function getHoroscopeChartController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const chart = await getMyHoroscopeChart(req.user.id);
    sendSuccess(res, 200, 'Horoscope chart fetched', chart);
  } catch (error) {
    next(error);
  }
}

export async function getHoroscopeCompatibilityQueryController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const targetId = String(req.query.targetUserId ?? '').trim();
    if (!targetId) {
      throw new AppError('targetUserId query parameter is required', 400);
    }
    const report = await getHoroscopeCompatibilityReport(req.user.id, targetId);
    sendSuccess(res, 200, 'Compatibility report generated', report);
  } catch (error) {
    next(error);
  }
}

export async function getHoroscopeCompatibilityByIdController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const report = await getHoroscopeCompatibilityReport(req.user.id, req.params.id);
    sendSuccess(res, 200, 'Compatibility report generated', report);
  } catch (error) {
    next(error);
  }
}
