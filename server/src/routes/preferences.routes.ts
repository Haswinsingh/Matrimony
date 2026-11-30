import { Router } from 'express';
import {
  getMyPreferencesController,
  updateMyPreferencesController,
} from '../controllers/dashboard.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { step6PreferencesSchema } from '../validators/registration.validator';

const router = Router();
router.use(authenticate);

router.get('/me', getMyPreferencesController);
router.patch('/me', validateBody(step6PreferencesSchema), updateMyPreferencesController);

export default router;
