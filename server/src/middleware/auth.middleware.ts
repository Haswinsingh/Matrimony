import { NextFunction, Request, Response } from 'express';
import { User } from '../models';
import { CSRF_COOKIE_NAME, verifyAccessToken } from '../services/token.service';
import type { Gender, UserRole } from '../types/domain';
import { AppError } from './errorHandler';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    role: UserRole;
    matrimonyId: string;
    gender: Gender;
  };
}

export async function authenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required', 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication required', 401);
    }

    const payload = verifyAccessToken(token);

    const user = await User.findById(payload.sub).select('+passwordChangedAt');
    if (!user || user.isDeleted || user.isSuspended || !user.isActive) {
      throw new AppError('Authentication invalid or account inactive', 401);
    }

    // Invalidate access tokens issued prior to a password change/reset
    if (user.passwordChangedAt && payload.iat) {
      const changedAtSec = Math.floor(user.passwordChangedAt.getTime() / 1000);
      if (payload.iat < changedAtSec) {
        throw new AppError('Session invalidated after password change. Please log in again.', 401);
      }
    }

    req.user = {
      id: String(user._id),
      role: user.role,
      matrimonyId: user.matrimonyId,
      gender: user.gender,
    };

    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    next(new AppError('Invalid or expired access token', 401));
  }
}

export function requireRoles(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError('Forbidden: insufficient permissions', 403));
      return;
    }

    next();
  };
}

export function requireGender(...allowedGenders: Gender[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401));
      return;
    }

    if (!allowedGenders.includes(req.user.gender)) {
      next(
        new AppError(
          `Access restricted: this portal is only available for ${allowedGenders.join(' / ')} member accounts.`,
          403,
        ),
      );
      return;
    }

    next();
  };
}

export function verifyCsrf(req: Request, _res: Response, next: NextFunction): void {
  const csrfCookie = req.cookies?.[CSRF_COOKIE_NAME];
  const csrfHeader = req.headers['x-csrf-token'];

  if (!csrfCookie || typeof csrfHeader !== 'string' || csrfCookie !== csrfHeader) {
    next(new AppError('Invalid CSRF token', 403));
    return;
  }

  next();
}
