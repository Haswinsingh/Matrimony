import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/errorHandler';
import {
  deleteProfilePhoto,
  getRegistrationStatus,
  reorderProfilePhotos,
  saveRegistrationProgress,
  startRegistration,
  submitRegistration,
  uploadHoroscopeDocument,
  uploadProfilePhoto,
} from '../services/registration.service';
import { sendSuccess } from '../utils/apiResponse';

export async function startRegistrationController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const status = await startRegistration(req.user.id);
    sendSuccess(res, 200, 'Registration session initialized', status);
  } catch (error) {
    next(error);
  }
}

export async function getRegistrationStatusController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const status = await getRegistrationStatus(req.user.id);
    sendSuccess(res, 200, 'Registration status fetched', status);
  } catch (error) {
    next(error);
  }
}

export async function saveProgressController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const { step, data } = req.body;
    const status = await saveRegistrationProgress(req.user.id, step, data);
    sendSuccess(res, 200, `Step ${step} saved successfully`, status);
  } catch (error) {
    next(error);
  }
}

export async function uploadPhotoController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    if (!req.file) throw new AppError('Image file is required', 400);
    const isPrimary = req.body?.isPrimary === 'true' || req.body?.isPrimary === true;
    const status = await uploadProfilePhoto(req.user.id, req.file, isPrimary);
    sendSuccess(res, 201, 'Profile photo uploaded', status);
  } catch (error) {
    next(error);
  }
}

export async function deletePhotoController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const publicId = decodeURIComponent(req.params.publicId);
    const status = await deleteProfilePhoto(req.user.id, publicId);
    sendSuccess(res, 200, 'Profile photo deleted', status);
  } catch (error) {
    next(error);
  }
}

export async function reorderPhotosController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const status = await reorderProfilePhotos(req.user.id, req.body.publicIds);
    sendSuccess(res, 200, 'Profile photos reordered', status);
  } catch (error) {
    next(error);
  }
}

export async function uploadHoroscopeDocController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    if (!req.file) throw new AppError('Horoscope document file is required', 400);
    const status = await uploadHoroscopeDocument(req.user.id, req.file);
    sendSuccess(res, 201, 'Horoscope document uploaded', status);
  } catch (error) {
    next(error);
  }
}

export async function submitRegistrationController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const status = await submitRegistration(req.user.id, req.body.acceptTerms);
    sendSuccess(res, 200, 'Profile submitted for admin approval', status);
  } catch (error) {
    next(error);
  }
}
