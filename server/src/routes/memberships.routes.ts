import { Router } from 'express';
import {
  getCurrentMembershipController,
  getMembershipHistoryController,
  listPlansController,
} from '../controllers/payment.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.get('/plans', listPlansController);
router.get('/current', authenticate, getCurrentMembershipController);
router.get('/history', authenticate, getMembershipHistoryController);

export default router;
