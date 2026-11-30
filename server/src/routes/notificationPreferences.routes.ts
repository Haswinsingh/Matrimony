import { Router } from 'express';
import {
  getNotificationPrefsController,
  updateNotificationPrefsController,
  updateNotificationPrefsSchema,
} from '../controllers/notifications.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';

const router = Router();
router.use(authenticate);

router.get('/', getNotificationPrefsController);
router.patch('/', validateBody(updateNotificationPrefsSchema), updateNotificationPrefsController);

export default router;
