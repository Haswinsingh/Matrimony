import { Router } from 'express';
import {
  addShortlistController,
  listShortlistsController,
  removeShortlistController,
} from '../controllers/discovery.controller';
import { authenticate } from '../middleware/auth.middleware';
import { interactionLimiter } from '../middleware/rateLimiters';
import { validateBody } from '../middleware/validate.middleware';
import { targetUserBodySchema } from '../validators/discovery.validator';

const router = Router();
router.use(authenticate, interactionLimiter);

router.get('/', listShortlistsController);
router.post('/', validateBody(targetUserBodySchema), addShortlistController);
router.delete('/:targetUserId', removeShortlistController);

export default router;
