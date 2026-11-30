import { Router } from 'express';
import {
  getMyHoroscopeController,
  updateMyHoroscopeController,
} from '../controllers/dashboard.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { updateHoroscopeSchema } from '../validators/dashboard.validator';

const router = Router();
router.use(authenticate);

router.get('/me', getMyHoroscopeController);
router.patch('/me', validateBody(updateHoroscopeSchema), updateMyHoroscopeController);

export default router;
