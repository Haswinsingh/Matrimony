import { Router, Response } from 'express';
import {
  adminCreateAdministratorController,
  adminDashboardController,
  adminListAdministratorsController,
  adminListApprovalsController,
  adminListLogsController,
  adminListMembersController,
  adminListReportsController,
  adminMemberDetailsController,
  adminMemberStatusActionController,
  adminProcessApprovalController,
  adminResolveReportController,
  adminUpdateAdministratorController,
  adminVerifyProfileController,
} from '../controllers/admin.controller';
import {
  adminListPaymentsController,
  adminReviewRefundController,
  adminUpdatePlanController,
} from '../controllers/payment.controller';
import { AuthenticatedRequest, authenticate, requireRoles } from '../middleware/auth.middleware';
import { interactionLimiter } from '../middleware/rateLimiters';
import { validateBody } from '../middleware/validate.middleware';
import { sendSuccess } from '../utils/apiResponse';
import {
  createAdministratorSchema,
  memberStatusActionSchema,
  processApprovalSchema,
  resolveReportSchema,
  updateAdministratorSchema,
  verifyProfileSchema,
} from '../validators/admin.validator';

import {
  adminReviewRefundSchema,
  adminUpdatePlanSchema,
} from '../validators/payment.validator';

const router = Router();

router.use(authenticate, requireRoles('ADMIN', 'SUPER_ADMIN'), interactionLimiter);

router.get('/ping', (req: AuthenticatedRequest, res: Response) => {
  return sendSuccess(res, 200, 'Admin access verified', {
    adminId: req.user?.id,
    role: req.user?.role,
  });
});

router.get('/dashboard', adminDashboardController);

router.get('/members', adminListMembersController);
router.get('/members/:id', adminMemberDetailsController);
router.patch(
  '/members/:id/status',
  validateBody(memberStatusActionSchema),
  adminMemberStatusActionController,
);

router.get('/approvals', adminListApprovalsController);
router.patch(
  '/approvals/:id',
  validateBody(processApprovalSchema),
  adminProcessApprovalController,
);

router.patch(
  '/verification/:id',
  validateBody(verifyProfileSchema),
  adminVerifyProfileController,
);

router.get('/reports', adminListReportsController);
router.patch('/reports/:id', validateBody(resolveReportSchema), adminResolveReportController);

router.get('/logs', adminListLogsController);
router.get('/payments', adminListPaymentsController);
router.patch('/plans/:tier', validateBody(adminUpdatePlanSchema), adminUpdatePlanController);
router.patch(
  '/refunds/:id',
  validateBody(adminReviewRefundSchema),
  adminReviewRefundController,
);

// SUPER_ADMIN only endpoints
router.get(
  '/administrators',
  requireRoles('SUPER_ADMIN'),
  adminListAdministratorsController,
);
router.post(
  '/administrators',
  requireRoles('SUPER_ADMIN'),
  validateBody(createAdministratorSchema),
  adminCreateAdministratorController,
);
router.patch(
  '/administrators/:id',
  requireRoles('SUPER_ADMIN'),
  validateBody(updateAdministratorSchema),
  adminUpdateAdministratorController,
);

export default router;
