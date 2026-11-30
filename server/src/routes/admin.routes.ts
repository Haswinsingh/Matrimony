import { Router, Response } from 'express';
import { AuthenticatedRequest, authenticate, requireRoles } from '../middleware/auth.middleware';
import { sendSuccess } from '../utils/apiResponse';

const router = Router();

router.use(authenticate, requireRoles('ADMIN', 'SUPER_ADMIN'));

router.get('/ping', (req: AuthenticatedRequest, res: Response) => {
  return sendSuccess(res, 200, 'Admin access verified', {
    adminId: req.user?.id,
    role: req.user?.role,
  });
});

export default router;
