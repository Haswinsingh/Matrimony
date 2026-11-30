import { NextFunction, Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/errorHandler';
import {
  adminListPaymentsAndAnalytics,
  adminReviewRefund,
  adminUpdateMembershipPlan,
  createMembershipOrder,
  getCurrentMembership,
  getMembershipHistory,
  listMembershipPlans,
  listMyPayments,
  processRazorpayWebhook,
  requestPaymentRefund,
  verifyAndCapturePayment,
} from '../services/payment.service';
import type { MembershipTier } from '../types/domain';
import { sendSuccess } from '../utils/apiResponse';

export async function listPlansController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const plans = await listMembershipPlans();
    sendSuccess(res, 200, 'Membership plans fetched', plans);
  } catch (error) {
    next(error);
  }
}

export async function getCurrentMembershipController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const current = await getCurrentMembership(req.user.id);
    sendSuccess(res, 200, 'Current membership fetched', current);
  } catch (error) {
    next(error);
  }
}

export async function getMembershipHistoryController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const history = await getMembershipHistory(req.user.id);
    sendSuccess(res, 200, 'Membership history fetched', history);
  } catch (error) {
    next(error);
  }
}

export async function createOrderController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const order = await createMembershipOrder(
      req.user.id,
      req.body.tier,
      req.body.actionType,
    );
    sendSuccess(res, 201, 'Order processed', order);
  } catch (error) {
    next(error);
  }
}

export async function verifyPaymentController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const result = await verifyAndCapturePayment(req.user.id, req.body);
    sendSuccess(res, 200, 'Payment verified and membership activated', result);
  } catch (error) {
    next(error);
  }
}

export async function paymentHistoryController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const payments = await listMyPayments(req.user.id);
    sendSuccess(res, 200, 'Payment history fetched', payments);
  } catch (error) {
    next(error);
  }
}

export async function requestRefundController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const refund = await requestPaymentRefund(
      req.user.id,
      req.body.paymentId,
      req.body.reason,
    );
    sendSuccess(res, 201, 'Refund request submitted', {
      id: String(refund._id),
      status: refund.status,
    });
  } catch (error) {
    next(error);
  }
}

export async function razorpayWebhookController(
  req: Request & { rawBody?: Buffer },
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const signature = req.get('x-razorpay-signature');
    if (!signature || !req.rawBody) {
      throw new AppError('Missing webhook signature or raw payload', 400);
    }
    const eventId = req.get('x-razorpay-event-id');
    const result = await processRazorpayWebhook(req.rawBody, signature, eventId);
    sendSuccess(res, 200, 'Webhook processed', result);
  } catch (error) {
    next(error);
  }
}

export async function adminListPaymentsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await adminListPaymentsAndAnalytics(
      req.query.status ? String(req.query.status) : undefined,
      Number(req.query.page ?? 1),
      Number(req.query.limit ?? 20),
    );
    sendSuccess(res, 200, 'Admin payments fetched', data);
  } catch (error) {
    next(error);
  }
}

export async function adminUpdatePlanController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const plan = await adminUpdateMembershipPlan(
      req.user.id,
      req.params.tier as MembershipTier,
      req.body,
    );
    sendSuccess(res, 200, 'Membership plan updated', plan);
  } catch (error) {
    next(error);
  }
}

export async function adminReviewRefundController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const refund = await adminReviewRefund(
      req.user.id,
      req.params.id,
      req.body.decision,
      req.body.resolutionNotes,
    );
    sendSuccess(res, 200, 'Refund reviewed', {
      id: String(refund._id),
      status: refund.status,
    });
  } catch (error) {
    next(error);
  }
}
