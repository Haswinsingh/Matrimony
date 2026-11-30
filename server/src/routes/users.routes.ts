import { Router } from 'express';
import {
  deactivateAccountController,
  getUserSettingsController,
  updateUserSettingsController,
} from '../controllers/dashboard.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import {
  deactivateAccountSchema,
  updateUserSettingsSchema,
} from '../validators/dashboard.validator';

const router = Router();
router.use(authenticate);

router.get('/me/settings', getUserSettingsController);
router.patch('/me/settings', validateBody(updateUserSettingsSchema), updateUserSettingsController);
router.post('/me/deactivate', validateBody(deactivateAccountSchema), deactivateAccountController);

export default router;
