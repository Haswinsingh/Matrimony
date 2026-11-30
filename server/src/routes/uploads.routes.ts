import { Router } from 'express';
import multer from 'multer';
import {
  deleteFileController,
  getFileAccessController,
  listFilesController,
  uploadFileController,
} from '../controllers/notifications.controller';
import { authenticate } from '../middleware/auth.middleware';
import { interactionLimiter } from '../middleware/rateLimiters';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
});

const router = Router();
router.use(authenticate, interactionLimiter);

router.get('/', listFilesController);
router.post('/', upload.single('file'), uploadFileController);
router.get('/:id/access', getFileAccessController);
router.delete('/:id', deleteFileController);

export default router;
