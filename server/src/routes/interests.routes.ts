import { Router } from 'express';
import {
  listReceivedInterestsController,
  listSentInterestsController,
  respondInterestController,
  sendInterestController,
  withdrawInterestController,
} from '../controllers/discovery.controller';
import { authenticate } from '../middleware/auth.middleware';
import { interactionLimiter } from '../middleware/rateLimiters';
import { validateBody } from '../middleware/validate.middleware';
import {
  respondInterestBodySchema,
  sendInterestBodySchema,
} from '../validators/discovery.validator';

const router = Router();
router.use(authenticate, interactionLimiter);

router.get('/sent', listSentInterestsController);
router.get('/received', listReceivedInterestsController);
router.post('/', validateBody(sendInterestBodySchema), sendInterestController);
router.patch('/:id/withdraw', withdrawInterestController);
router.patch('/:id/respond', validateBody(respondInterestBodySchema), respondInterestController);

export default router;
