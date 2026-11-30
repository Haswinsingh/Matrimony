import crypto from 'crypto';
import { Types } from 'mongoose';
import Razorpay from 'razorpay';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import {
  AdminLog,
  MembershipPlan,
  MembershipSubscription,
  Notification,
  Payment,
  PaymentActionType,
  PaymentWebhookEvent,
  Profile,
  Refund,
} from '../models';
import type { MembershipTier } from '../types/domain';

const DEFAULT_PLANS: Array<{
  tier: MembershipTier;
  name: string;
  description: string;
  priceInr: number;
  pricePaise: number;
  durationDays: number;
  interactionLimit: number;
  features: string[];
}> = [
  {
    tier: 'FREE',
    name: 'Free',
    description: 'Basic profile and limited discovery',
    priceInr: 0,
    pricePaise: 0,
    durationDays: 0,
    interactionLimit: 5,
    features: ['Basic profile', 'Limited profile discovery', 'Basic matchmaking'],
  },
  {
    tier: 'BASIC',
    name: 'Basic',
    description: 'Extended discovery and increased interactions',
    priceInr: 1499,
    pricePaise: 149900,
    durationDays: 90,
    interactionLimit: 30,
    features: [
      'Extended profile discovery',
      'Increased interaction limits (30)',
      'Horoscope compatibility summary',
    ],
  },
  {
    tier: 'PREMIUM',
    name: 'Premium',
    description: 'Advanced search and enhanced visibility',
    priceInr: 2999,
    pricePaise: 299900,
    durationDays: 90,
    interactionLimit: -1,
    features: [
      'Advanced search',
      'Unlimited profile interactions',
      'Enhanced visibility & verified badge priority',
    ],
  },
  {
    tier: 'PREMIUM_PLUS',
    name: 'Premium Plus',
    description: 'All premium features with priority placement',
    priceInr: 4999,
    pricePaise: 499900,
    durationDays: 180,
    interactionLimit: -1,
    features: [
      'All Premium features',
      'Priority visibility in search',
      'Additional membership benefits & 6-month validity',
    ],
  },
];

function getRazorpayClient(): Razorpay {
  const keyId = env.RAZORPAY_KEY_ID;
  const keySecret = env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new AppError('Razorpay credentials are not configured', 503);
  }

  if (keyId.startsWith('rzp_live_') && !env.RAZORPAY_LIVE_MODE) {
    throw new AppError('Live Razorpay payments are disabled in this environment', 403);
  }

  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

function getEffectiveKeySecret(): string {
  if (env.NODE_ENV === 'test') {
    return env.RAZORPAY_KEY_SECRET ?? 'test_razorpay_key_secret_123456';
  }
  if (!env.RAZORPAY_KEY_SECRET) {
    throw new AppError('Razorpay key secret is not configured', 503);
  }
  return env.RAZORPAY_KEY_SECRET;
}

function getEffectiveWebhookSecret(): string {
  if (env.NODE_ENV === 'test') {
    return env.RAZORPAY_WEBHOOK_SECRET ?? 'test_razorpay_webhook_secret_123456';
  }
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    throw new AppError('Razorpay webhook secret is not configured', 503);
  }
  return env.RAZORPAY_WEBHOOK_SECRET;
}

export async function ensureDefaultPlans() {
  const count = await MembershipPlan.countDocuments();
  if (count === 0) {
    await MembershipPlan.insertMany(DEFAULT_PLANS);
  }
}

export async function listMembershipPlans() {
  await ensureDefaultPlans();
  const plans = await MembershipPlan.find({ isActive: true }).sort({ pricePaise: 1 }).lean();
  return plans.map((p) => ({
    id: String(p._id),
    tier: p.tier,
    name: p.name,
    description: p.description,
    priceInr: p.priceInr,
    pricePaise: p.pricePaise,
    durationDays: p.durationDays,
    interactionLimit: p.interactionLimit,
    features: p.features,
  }));
}

export async function getCurrentMembership(userId: string) {
  await ensureDefaultPlans();
  const now = new Date();

  // Auto-expire any ACTIVE paid subscription past its endDate
  await MembershipSubscription.updateMany(
    {
      userId,
      status: 'ACTIVE',
      endDate: { $lt: now },
    },
    { $set: { status: 'EXPIRED' } },
  );

  const activeSub = await MembershipSubscription.findOne({
    userId,
    status: 'ACTIVE',
  })
    .sort({ createdAt: -1 })
    .lean();

  if (!activeSub) {
    await Profile.updateOne({ userId }, { $set: { membershipTier: 'FREE' } });
    return {
      tier: 'FREE' as MembershipTier,
      status: 'ACTIVE',
      startDate: null,
      endDate: null,
      isExpired: false,
    };
  }

  return {
    id: String(activeSub._id),
    tier: activeSub.tier,
    status: activeSub.status,
    startDate: activeSub.startDate,
    endDate: activeSub.endDate ?? null,
    isExpired: false,
  };
}

export async function getMembershipHistory(userId: string) {
  const subs = await MembershipSubscription.find({ userId })
    .sort({ createdAt: -1 })
    .lean();

  return subs.map((s) => ({
    id: String(s._id),
    tier: s.tier,
    status: s.status,
    startDate: s.startDate,
    endDate: s.endDate ?? null,
    createdAt: s.createdAt,
  }));
}

async function activateMembershipForPayment(
  userId: Types.ObjectId,
  planId: Types.ObjectId,
  tier: MembershipTier,
  durationDays: number,
  paymentId?: Types.ObjectId,
) {
  const now = new Date();
  const existingActive = await MembershipSubscription.findOne({
    userId,
    status: 'ACTIVE',
  });

  let startDate = now;
  if (existingActive) {
    if (existingActive.tier === tier && existingActive.endDate && existingActive.endDate > now) {
      // Renewal: extend from existing endDate
      startDate = existingActive.startDate;
      existingActive.endDate = new Date(
        existingActive.endDate.getTime() + durationDays * 24 * 60 * 60 * 1000,
      );
      if (paymentId) existingActive.paymentId = paymentId;
      await existingActive.save();
      await Profile.updateOne({ userId }, { $set: { membershipTier: tier } });
      return existingActive;
    }

    existingActive.status = 'UPGRADED';
    await existingActive.save();
  }

  const endDate =
    durationDays > 0
      ? new Date(startDate.getTime() + durationDays * 24 * 60 * 60 * 1000)
      : undefined;

  const sub = await MembershipSubscription.create({
    userId,
    planId,
    tier,
    status: 'ACTIVE',
    startDate,
    endDate,
    paymentId,
  });

  await Profile.updateOne({ userId }, { $set: { membershipTier: tier } });
  return sub;
}

export async function createMembershipOrder(
  userId: string,
  tier: MembershipTier,
  actionType: PaymentActionType = 'NEW',
) {
  await ensureDefaultPlans();
  const plan = await MembershipPlan.findOne({ tier, isActive: true });
  if (!plan) throw new AppError('Selected membership plan is unavailable', 404);

  if (tier === 'FREE') {
    await MembershipSubscription.updateMany(
      { userId, status: 'ACTIVE' },
      { $set: { status: 'CANCELLED' } },
    );
    await Profile.updateOne({ userId }, { $set: { membershipTier: 'FREE' } });
    return {
      requiresPayment: false,
      tier: 'FREE' as MembershipTier,
      message: 'Switched to Free plan',
    };
  }

  let orderId: string;
  let keyId: string;

  if (env.NODE_ENV === 'test') {
    orderId = `order_test_${crypto.randomBytes(6).toString('hex')}`;
    keyId = env.RAZORPAY_KEY_ID ?? 'rzp_test_mock_key';
  } else {
    const client = getRazorpayClient();
    const order = await client.orders.create({
      amount: plan.pricePaise,
      currency: 'INR',
      receipt: `tm_${userId.slice(-6)}_${Date.now()}`,
      notes: {
        userId,
        tier: plan.tier,
        actionType,
      },
    });
    orderId = order.id;
    keyId = env.RAZORPAY_KEY_ID!;
  }

  await Payment.create({
    userId: new Types.ObjectId(userId),
    planId: plan._id,
    tier: plan.tier,
    amountPaise: plan.pricePaise,
    currency: 'INR',
    razorpayOrderId: orderId,
    status: 'CREATED',
    actionType,
  });

  return {
    requiresPayment: true,
    orderId,
    amountPaise: plan.pricePaise,
    currency: 'INR',
    keyId,
    plan: {
      tier: plan.tier,
      name: plan.name,
      priceInr: plan.priceInr,
      durationDays: plan.durationDays,
    },
  };
}

export function computeRazorpaySignature(orderId: string, paymentId: string): string {
  const secret = getEffectiveKeySecret();
  return crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

export async function verifyAndCapturePayment(
  userId: string,
  input: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  },
) {
  const payment = await Payment.findOne({ razorpayOrderId: input.razorpayOrderId });
  if (!payment) throw new AppError('Order not found', 404);

  if (String(payment.userId) !== userId) {
    throw new AppError('Forbidden: you do not own this payment order', 403);
  }

  // Idempotent return if already captured
  if (payment.status === 'CAPTURED') {
    const current = await getCurrentMembership(userId);
    return { paymentId: String(payment._id), status: payment.status, membership: current };
  }

  const expectedSig = computeRazorpaySignature(
    input.razorpayOrderId,
    input.razorpayPaymentId,
  );
  const sigBuf = Buffer.from(input.razorpaySignature, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');

  const isValid = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  if (!isValid) {
    payment.status = 'FAILED';
    payment.failureReason = 'Invalid Razorpay signature';
    await payment.save();
    throw new AppError('Payment signature verification failed', 400);
  }

  const plan = await MembershipPlan.findById(payment.planId);
  if (!plan) throw new AppError('Associated membership plan not found', 404);

  payment.razorpayPaymentId = input.razorpayPaymentId;
  payment.razorpaySignatureVerified = true;
  payment.status = 'CAPTURED';
  await payment.save();

  const sub = await activateMembershipForPayment(
    payment.userId,
    plan._id as Types.ObjectId,
    plan.tier,
    plan.durationDays,
    payment._id as Types.ObjectId,
  );

  await Notification.create({
    userId: payment.userId,
    type: 'SYSTEM',
    title: 'Membership Activated',
    message: `Your ${plan.name} membership is now active.`,
  });

  return {
    paymentId: String(payment._id),
    status: payment.status,
    membership: {
      tier: sub.tier,
      status: sub.status,
      startDate: sub.startDate,
      endDate: sub.endDate ?? null,
    },
  };
}

export async function processRazorpayWebhook(
  rawBody: Buffer,
  signature: string,
  eventIdHeader?: string,
) {
  const secret = getEffectiveWebhookSecret();
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new AppError('Invalid webhook signature', 400);
  }

  const payload = JSON.parse(rawBody.toString('utf8'));
  const eventType = String(payload.event ?? 'unknown');
  const entity = payload.payload?.payment?.entity;
  const orderId = entity?.order_id as string | undefined;
  const paymentId = entity?.id as string | undefined;
  const eventId = eventIdHeader || `${eventType}:${paymentId ?? orderId ?? Date.now()}`;

  const existingEvent = await PaymentWebhookEvent.findOne({ eventId }).lean();
  if (existingEvent) {
    return { processed: true, duplicate: true, eventId };
  }

  const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');

  if (eventType === 'payment.captured' && orderId && paymentId) {
    const payment = await Payment.findOne({ razorpayOrderId: orderId });
    if (payment && payment.status !== 'CAPTURED') {
      const plan = await MembershipPlan.findById(payment.planId);
      payment.status = 'CAPTURED';
      payment.razorpayPaymentId = paymentId;
      payment.razorpaySignatureVerified = true;
      await payment.save();
      if (plan) {
        await activateMembershipForPayment(
          payment.userId,
          plan._id as Types.ObjectId,
          plan.tier,
          plan.durationDays,
          payment._id as Types.ObjectId,
        );
      }
    }
  } else if (eventType === 'payment.failed' && orderId) {
    await Payment.updateOne(
      { razorpayOrderId: orderId, status: 'CREATED' },
      { $set: { status: 'FAILED', failureReason: entity?.error_description ?? 'Payment failed' } },
    );
  }

  await PaymentWebhookEvent.create({
    eventId,
    eventType,
    payloadHash,
    status: 'PROCESSED',
  });

  return { processed: true, duplicate: false, eventId };
}

export async function listMyPayments(userId: string) {
  const payments = await Payment.find({ userId }).sort({ createdAt: -1 }).lean();
  return payments.map((p) => ({
    id: String(p._id),
    tier: p.tier,
    amountInr: Math.round(p.amountPaise / 100),
    currency: p.currency,
    razorpayOrderId: p.razorpayOrderId,
    razorpayPaymentId: p.razorpayPaymentId,
    status: p.status,
    actionType: p.actionType,
    createdAt: p.createdAt,
  }));
}

export async function requestPaymentRefund(userId: string, paymentId: string, reason: string) {
  const payment = await Payment.findById(paymentId);
  if (!payment) throw new AppError('Payment not found', 404);
  if (String(payment.userId) !== userId) {
    throw new AppError('Forbidden: you can only request refunds for your own payments', 403);
  }
  if (payment.status !== 'CAPTURED') {
    throw new AppError('Only captured payments are eligible for refund requests', 400);
  }

  const existing = await Refund.findOne({ paymentId: payment._id }).lean();
  if (existing) {
    throw new AppError('A refund request already exists for this payment', 409);
  }

  return Refund.create({
    paymentId: payment._id,
    userId: payment.userId,
    amountPaise: payment.amountPaise,
    reason,
    status: 'REQUESTED',
  });
}

// --- ADMIN PAYMENT & PLAN MANAGEMENT ---
export async function adminUpdateMembershipPlan(
  adminId: string,
  tier: MembershipTier,
  updates: {
    name?: string;
    description?: string;
    priceInr?: number;
    durationDays?: number;
    interactionLimit?: number;
    features?: string[];
    isActive?: boolean;
  },
) {
  await ensureDefaultPlans();
  const plan = await MembershipPlan.findOne({ tier });
  if (!plan) throw new AppError('Plan not found', 404);

  const prev = { priceInr: plan.priceInr, durationDays: plan.durationDays, isActive: plan.isActive };

  if (updates.name !== undefined) plan.name = updates.name;
  if (updates.description !== undefined) plan.description = updates.description;
  if (updates.priceInr !== undefined) {
    plan.priceInr = updates.priceInr;
    plan.pricePaise = Math.round(updates.priceInr * 100);
  }
  if (updates.durationDays !== undefined) plan.durationDays = updates.durationDays;
  if (updates.interactionLimit !== undefined) plan.interactionLimit = updates.interactionLimit;
  if (updates.features !== undefined) plan.features = updates.features;
  if (updates.isActive !== undefined) plan.isActive = updates.isActive;
  await plan.save();

  await AdminLog.create({
    adminId: new Types.ObjectId(adminId),
    action: 'UPDATE_MEMBERSHIP_PLAN',
    targetType: 'PAYMENT',
    targetId: tier,
    previousState: prev,
    newState: { priceInr: plan.priceInr, durationDays: plan.durationDays, isActive: plan.isActive },
  });

  return plan;
}

export async function adminListPaymentsAndAnalytics(status?: string, page = 1, limit = 20) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;
  const filter = status ? { status } : {};

  const [payments, total, revenueAgg, activeSubsCount, refunds] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).lean(),
    Payment.countDocuments(filter),
    Payment.aggregate([
      { $match: { status: 'CAPTURED' } },
      { $group: { _id: null, totalPaise: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
    ]),
    MembershipSubscription.countDocuments({ status: 'ACTIVE' }),
    Refund.find().sort({ createdAt: -1 }).limit(30).lean(),
  ]);

  const totalRevenueInr = Math.round(((revenueAgg[0]?.totalPaise as number) ?? 0) / 100);
  const capturedCount = (revenueAgg[0]?.count as number) ?? 0;

  return {
    analytics: {
      totalRevenueInr,
      capturedCount,
      activeSubscriptions: activeSubsCount,
      pendingRefunds: refunds.filter((r) => r.status === 'REQUESTED').length,
    },
    payments: payments.map((p) => ({
      id: String(p._id),
      userId: String(p.userId),
      tier: p.tier,
      amountInr: Math.round(p.amountPaise / 100),
      razorpayOrderId: p.razorpayOrderId,
      razorpayPaymentId: p.razorpayPaymentId,
      status: p.status,
      actionType: p.actionType,
      createdAt: p.createdAt,
    })),
    refunds: refunds.map((r) => ({
      id: String(r._id),
      paymentId: String(r.paymentId),
      userId: String(r.userId),
      amountInr: Math.round(r.amountPaise / 100),
      reason: r.reason,
      status: r.status,
      resolutionNotes: r.resolutionNotes,
      createdAt: r.createdAt,
    })),
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function adminReviewRefund(
  adminId: string,
  refundId: string,
  decision: 'APPROVED' | 'REJECTED' | 'PROCESSED',
  resolutionNotes: string,
) {
  const refund = await Refund.findById(refundId);
  if (!refund) throw new AppError('Refund request not found', 404);

  const prevStatus = refund.status;
  refund.status = decision;
  refund.reviewedBy = new Types.ObjectId(adminId);
  refund.reviewedAt = new Date();
  refund.resolutionNotes = resolutionNotes;
  await refund.save();

  if (decision === 'PROCESSED') {
    await Payment.updateOne({ _id: refund.paymentId }, { $set: { status: 'REFUNDED' } });
    await MembershipSubscription.updateMany(
      { paymentId: refund.paymentId, status: 'ACTIVE' },
      { $set: { status: 'CANCELLED' } },
    );
    await Profile.updateOne({ userId: refund.userId }, { $set: { membershipTier: 'FREE' } });
  }

  await AdminLog.create({
    adminId: new Types.ObjectId(adminId),
    action: `REFUND_${decision}`,
    targetType: 'PAYMENT',
    targetId: String(refund._id),
    previousState: { status: prevStatus },
    newState: { status: decision },
    reason: resolutionNotes,
  });

  return refund;
}
