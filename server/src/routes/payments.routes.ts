import { Router } from 'express';
import {
  createOrderController,
  paymentHistoryController,
  razorpayWebhookController,
  requestRefundController,
  verifyPaymentController,
} from '../controllers/payment.controller';
import { authenticate } from '../middleware/auth.middleware';
import { interactionLimiter } from '../middleware/rateLimiters';
import { validateBody } from '../middleware/validate.middleware';
import {
  createOrderSchema,
  requestRefundSchema,
  verifyPaymentSchema,
} from '../validators/payment.validator';

const router = Router();

// Webhook uses raw body signature verification (not Bearer auth)
router.post('/webhook', razorpayWebhookController);

router.use(authenticate, interactionLimiter);
router.post('/create-order', validateBody(createOrderSchema), createOrderController);
router.post('/verify', validateBody(verifyPaymentSchema), verifyPaymentController);
router.get('/history', paymentHistoryController);
router.post('/refunds', validateBody(requestRefundSchema), requestRefundController);

export default router;
