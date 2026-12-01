import { Router } from 'express';
import {
  getDashboardSummaryController,
  getFemaleDashboardController,
  getMaleDashboardController,
} from '../controllers/dashboard.controller';
import { authenticate, requireGender } from '../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/summary', getDashboardSummaryController);
router.get('/male', requireGender('MALE'), getMaleDashboardController);
router.get('/female', requireGender('FEMALE'), getFemaleDashboardController);

export default router;

