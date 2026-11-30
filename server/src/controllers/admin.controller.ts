import { NextFunction, Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/errorHandler';
import {
  RequestMetadata,
  createAdministrator,
  getAdminDashboardAnalytics,
  getAdminMemberDetails,
  listAdminAuditLogs,
  listAdminMembers,
  listAdminReports,
  listAdministrators,
  listPendingApprovals,
  processProfileApproval,
  resolveAdminReport,
  suspendOrRestoreMember,
  updateAdministrator,
  verifyMemberProfile,
} from '../services/admin.service';
import { sendSuccess } from '../utils/apiResponse';

function extractMeta(req: Request): RequestMetadata {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent'),
  };
}

export async function adminDashboardController(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getAdminDashboardAnalytics();
    sendSuccess(res, 200, 'Admin dashboard analytics fetched', data);
  } catch (error) {
    next(error);
  }
}

export async function adminListMembersController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listAdminMembers({
      q: req.query.q ? String(req.query.q) : undefined,
      gender: req.query.gender as 'MALE' | 'FEMALE' | undefined,
      approvalStatus: req.query.approvalStatus as
        | 'PENDING'
        | 'APPROVED'
        | 'REJECTED'
        | 'SUSPENDED'
        | undefined,
      location: req.query.location ? String(req.query.location) : undefined,
      dateFrom: req.query.dateFrom ? String(req.query.dateFrom) : undefined,
      dateTo: req.query.dateTo ? String(req.query.dateTo) : undefined,
      deactivationOnly: req.query.deactivationOnly === 'true',
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 15),
    });
    sendSuccess(res, 200, 'Members fetched', result.items, result.meta);
  } catch (error) {
    next(error);
  }
}

export async function adminMemberDetailsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getAdminMemberDetails(req.params.id);
    sendSuccess(res, 200, 'Member details fetched', data);
  } catch (error) {
    next(error);
  }
}

export async function adminListApprovalsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listPendingApprovals(
      Number(req.query.page ?? 1),
      Number(req.query.limit ?? 15),
    );
    sendSuccess(res, 200, 'Pending approvals fetched', result.items, result.meta);
  } catch (error) {
    next(error);
  }
}

export async function adminProcessApprovalController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const profile = await processProfileApproval(
      req.user.id,
      req.params.id,
      req.body.decision,
      req.body.reason,
      req.body.internalNote,
      extractMeta(req),
    );
    sendSuccess(res, 200, 'Profile review processed', {
      userId: String(profile.userId),
      approvalStatus: profile.approvalStatus,
    });
  } catch (error) {
    next(error);
  }
}

export async function adminMemberStatusActionController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const result = await suspendOrRestoreMember(
      req.user.id,
      req.params.id,
      req.body.action,
      req.body.reason,
      extractMeta(req),
    );
    sendSuccess(res, 200, 'Member account status updated', result);
  } catch (error) {
    next(error);
  }
}

export async function adminVerifyProfileController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const profile = await verifyMemberProfile(
      req.user.id,
      req.params.id,
      req.body.evidence,
      req.body.internalNote,
      extractMeta(req),
    );
    sendSuccess(res, 200, 'Profile manually verified', {
      userId: String(profile.userId),
      isVerified: profile.isVerified,
      verifiedAt: profile.verifiedAt,
    });
  } catch (error) {
    next(error);
  }
}

export async function adminListReportsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listAdminReports(
      req.query.status ? String(req.query.status) : undefined,
      Number(req.query.page ?? 1),
      Number(req.query.limit ?? 15),
    );
    sendSuccess(res, 200, 'Reports fetched', result.items, result.meta);
  } catch (error) {
    next(error);
  }
}

export async function adminResolveReportController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const report = await resolveAdminReport(
      req.user.id,
      req.params.id,
      req.body.status,
      req.body.resolutionNotes,
      extractMeta(req),
    );
    sendSuccess(res, 200, 'Report resolved', {
      id: String(report._id),
      status: report.status,
    });
  } catch (error) {
    next(error);
  }
}

export async function adminListLogsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listAdminAuditLogs(
      Number(req.query.page ?? 1),
      Number(req.query.limit ?? 20),
      req.query.action ? String(req.query.action) : undefined,
    );
    sendSuccess(res, 200, 'Audit logs fetched', result.items, result.meta);
  } catch (error) {
    next(error);
  }
}

export async function adminListAdministratorsController(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const admins = await listAdministrators();
    sendSuccess(res, 200, 'Administrators fetched', admins);
  } catch (error) {
    next(error);
  }
}

export async function adminCreateAdministratorController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const created = await createAdministrator(req.user.id, req.body, extractMeta(req));
    sendSuccess(res, 201, 'Administrator provisioned', created);
  } catch (error) {
    next(error);
  }
}

export async function adminUpdateAdministratorController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const updated = await updateAdministrator(
      req.user.id,
      req.params.id,
      req.body,
      extractMeta(req),
    );
    sendSuccess(res, 200, 'Administrator updated', updated);
  } catch (error) {
    next(error);
  }
}
