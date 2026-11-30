import { Router } from 'express';
import { matchesController } from '../controllers/discovery.controller';
import { authenticate } from '../middleware/auth.middleware';
import { searchLimiter } from '../middleware/rateLimiters';

const router = Router();
router.use(authenticate, searchLimiter);

router.get('/', matchesController);

export default router;
