import { Router } from 'express';
import multer from 'multer';
import {
  deletePhotoController,
  getRegistrationStatusController,
  reorderPhotosController,
  saveProgressController,
  startRegistrationController,
  submitRegistrationController,
  uploadHoroscopeDocController,
  uploadPhotoController,
} from '../controllers/registration.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import {
  reorderPhotosSchema,
  saveProgressSchema,
  submitRegistrationSchema,
} from '../validators/registration.validator';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max
    files: 1,
  },
});

const router = Router();

router.use(authenticate);

router.post('/start', startRegistrationController);
router.get('/status', getRegistrationStatusController);
router.patch('/save-progress', validateBody(saveProgressSchema), saveProgressController);
router.post('/submit', validateBody(submitRegistrationSchema), submitRegistrationController);

router.post('/upload-photo', upload.single('photo'), uploadPhotoController);
router.delete('/photo/:publicId', deletePhotoController);
router.patch('/reorder-photos', validateBody(reorderPhotosSchema), reorderPhotosController);
router.post('/upload-horoscope', upload.single('document'), uploadHoroscopeDocController);

export default router;
