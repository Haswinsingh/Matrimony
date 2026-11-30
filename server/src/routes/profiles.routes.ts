import { Router } from 'express';
import {
  getMyProfileController,
  updateMyProfileController,
} from '../controllers/dashboard.controller';
import { getProfileByIdController } from '../controllers/discovery.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { updateMyProfileSchema } from '../validators/dashboard.validator';

const router = Router();
router.use(authenticate);

router.get('/me', getMyProfileController);
router.patch('/me', validateBody(updateMyProfileSchema), updateMyProfileController);
router.get('/:id', getProfileByIdController);
router.get('/:id', getProfileByIdController);

export default router;
