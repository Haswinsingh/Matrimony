import { Router } from 'express';
import { searchController } from '../controllers/discovery.controller';
import { authenticate } from '../middleware/auth.middleware';
import { searchLimiter } from '../middleware/rateLimiters';

const router = Router();
router.use(authenticate, searchLimiter);

router.get('/', searchController);

export default router;
