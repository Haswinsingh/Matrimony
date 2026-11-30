import { Router } from 'express';
import {
  deleteNotificationController,
  listNotificationsController,
  markAllReadController,
  markReadController,
  unreadCountController,
} from '../controllers/notifications.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', listNotificationsController);
router.get('/unread-count', unreadCountController);
router.patch('/read-all', markAllReadController);
router.patch('/:id/read', markReadController);
router.delete('/:id', deleteNotificationController);

export default router;
