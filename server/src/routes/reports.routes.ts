import { Router } from 'express';
import { reportMemberController } from '../controllers/discovery.controller';
import { authenticate } from '../middleware/auth.middleware';
import { interactionLimiter } from '../middleware/rateLimiters';
import { validateBody } from '../middleware/validate.middleware';
import { reportBodySchema } from '../validators/discovery.validator';

const router = Router();
router.use(authenticate, interactionLimiter);

router.post('/', validateBody(reportBodySchema), reportMemberController);

export default router;
