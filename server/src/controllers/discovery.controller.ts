import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/errorHandler';
import {
  addShortlist,
  blockMember,
  listBlockedMembers,
  listInterests,
  listShortlists,
  removeShortlist,
  reportMember,
  respondToInterest,
  sendInterest,
  unblockMember,
  withdrawInterest,
} from '../services/interaction.service';
import {
  getProfileDetailsById,
  getRecommendedMatches,
  searchPartnerProfiles,
} from '../services/search.service';
import { sendError, sendSuccess } from '../utils/apiResponse';
import { searchQuerySchema } from '../validators/discovery.validator';

export async function searchController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const parsed = searchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendError(res, 400, 'Invalid search filters', parsed.error.flatten().fieldErrors);
      return;
    }
    const result = await searchPartnerProfiles(req.user.id, parsed.data);
    sendSuccess(res, 200, 'Search results fetched', result.items, result.meta);
  } catch (error) {
    next(error);
  }
}

export async function matchesController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 12);
    const result = await getRecommendedMatches(req.user.id, page, limit);
    sendSuccess(res, 200, 'Recommended matches fetched', result.items, result.meta);
  } catch (error) {
    next(error);
  }
}

export async function getProfileByIdController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const details = await getProfileDetailsById(req.user.id, req.params.id);
    sendSuccess(res, 200, 'Profile details fetched', details);
  } catch (error) {
    next(error);
  }
}

export async function addShortlistController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const item = await addShortlist(req.user.id, req.body.targetUserId);
    sendSuccess(res, 201, 'Profile shortlisted', { id: String(item._id) });
  } catch (error) {
    next(error);
  }
}

export async function removeShortlistController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    await removeShortlist(req.user.id, req.params.targetUserId);
    sendSuccess(res, 200, 'Removed from shortlist');
  } catch (error) {
    next(error);
  }
}

export async function listShortlistsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 12);
    const result = await listShortlists(req.user.id, page, limit);
    sendSuccess(res, 200, 'Shortlisted profiles fetched', result.items, result.meta);
  } catch (error) {
    next(error);
  }
}

export async function sendInterestController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const interest = await sendInterest(req.user.id, req.body.receiverId, req.body.message);
    sendSuccess(res, 201, 'Interest sent successfully', {
      id: String(interest._id),
      status: interest.status,
    });
  } catch (error) {
    next(error);
  }
}

export async function withdrawInterestController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const interest = await withdrawInterest(req.user.id, req.params.id);
    sendSuccess(res, 200, 'Interest withdrawn', {
      id: String(interest._id),
      status: interest.status,
    });
  } catch (error) {
    next(error);
  }
}

export async function respondInterestController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const interest = await respondToInterest(req.user.id, req.params.id, req.body.decision);
    sendSuccess(res, 200, `Interest ${interest.status.toLowerCase()}`, {
      id: String(interest._id),
      status: interest.status,
    });
  } catch (error) {
    next(error);
  }
}

export async function listSentInterestsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 12);
    const result = await listInterests(req.user.id, 'sent', page, limit);
    sendSuccess(res, 200, 'Sent interests fetched', result.items, result.meta);
  } catch (error) {
    next(error);
  }
}

export async function listReceivedInterestsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 12);
    const result = await listInterests(req.user.id, 'received', page, limit);
    sendSuccess(res, 200, 'Received interests fetched', result.items, result.meta);
  } catch (error) {
    next(error);
  }
}

export async function blockMemberController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    await blockMember(req.user.id, req.body.targetUserId);
    sendSuccess(res, 201, 'Member blocked');
  } catch (error) {
    next(error);
  }
}

export async function unblockMemberController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    await unblockMember(req.user.id, req.params.targetUserId);
    sendSuccess(res, 200, 'Member unblocked');
  } catch (error) {
    next(error);
  }
}

export async function listBlockedController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const items = await listBlockedMembers(req.user.id);
    sendSuccess(res, 200, 'Blocked members fetched', items);
  } catch (error) {
    next(error);
  }
}

export async function reportMemberController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const report = await reportMember(
      req.user.id,
      req.body.reportedUserId,
      req.body.reason,
      req.body.details,
    );
    sendSuccess(res, 201, 'Report submitted for administrative review', {
      id: String(report._id),
      status: report.status,
    });
  } catch (error) {
    next(error);
  }
}
