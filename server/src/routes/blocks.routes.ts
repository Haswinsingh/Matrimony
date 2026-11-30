import { Router } from 'express';
import {
  blockMemberController,
  listBlockedController,
  unblockMemberController,
} from '../controllers/discovery.controller';
import { authenticate } from '../middleware/auth.middleware';
import { interactionLimiter } from '../middleware/rateLimiters';
import { validateBody } from '../middleware/validate.middleware';
import { targetUserBodySchema } from '../validators/discovery.validator';

const router = Router();
router.use(authenticate, interactionLimiter);

router.get('/', listBlockedController);
router.post('/', validateBody(targetUserBodySchema), blockMemberController);
router.delete('/:targetUserId', unblockMemberController);

export default router;
