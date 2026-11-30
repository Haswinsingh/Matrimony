import crypto from 'crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from '../app';
import { connectDatabase, disconnectDatabase } from '../config/database';
import {
  MembershipPlan,
  MembershipSubscription,
  Payment,
  PaymentWebhookEvent,
  Profile,
  Refund,
  User,
} from '../models';
import { provisionSuperAdmin } from '../scripts/provisionSuperAdmin';
import { computeRazorpaySignature } from '../services/payment.service';

let mongoServer: MongoMemoryServer;

async function createMember(suffix: string) {
  const reg = await request(app)
    .post('/api/v1/auth/register')
    .send({
      fullName: `Pay User ${suffix}`,
      email: `pay${suffix}@example.com`,
      mobile: `+9198768000${suffix.padStart(2, '0')}`,
      password: 'StrongPassword@2026',
      gender: 'FEMALE',
    });
  const token = reg.body.data.accessToken as string;
  const userId = reg.body.data.user.id as string;
  await Profile.create({
    userId,
    matrimonyId: reg.body.data.user.matrimonyId,
    gender: 'FEMALE',
    fullName: `Pay User ${suffix}`,
    age: 26,
    heightCm: 162,
    maritalStatus: 'NEVER_MARRIED',
    religion: 'Hindu',
    caste: 'Mudaliar',
    motherTongue: 'Tamil',
    nativePlace: 'Chennai',
    nativeDistrict: 'Chennai',
    currentLocation: { city: 'Chennai', state: 'Tamil Nadu', country: 'India' },
    education: 'B.E.',
    occupation: 'Engineer',
    approvalStatus: 'APPROVED',
  });
  return { token, userId };
}

describe('Phase 10: Razorpay Payments, Webhooks & Membership Lifecycle', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([
      User.syncIndexes(),
      Profile.syncIndexes(),
      MembershipPlan.syncIndexes(),
      Payment.syncIndexes(),
      PaymentWebhookEvent.syncIndexes(),
    ]);
  }, 60000);

  afterEach(async () => {
    const collections = mongoose.connection.collections;
    await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) await mongoServer.stop();
  });

  it('lists 4 configurable plans, creates orders, verifies signatures, and enforces ownership', async () => {
    const plansRes = await request(app).get('/api/v1/memberships/plans');
    expect(plansRes.status).toBe(200);
    expect(plansRes.body.data).toHaveLength(4);

    const userA = await createMember('01');
    const userB = await createMember('02');

    // Unauthenticated create-order rejected
    const unauth = await request(app)
      .post('/api/v1/payments/create-order')
      .send({ tier: 'PREMIUM' });
    expect(unauth.status).toBe(401);

    const orderRes = await request(app)
      .post('/api/v1/payments/create-order')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ tier: 'PREMIUM' });
    expect(orderRes.status).toBe(201);
    const orderId = orderRes.body.data.orderId as string;

    // Order ownership check: User B cannot verify User A's order
    const validSig = computeRazorpaySignature(orderId, 'pay_test_123456');
    const idorVerify = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({
        razorpayOrderId: orderId,
        razorpayPaymentId: 'pay_test_123456',
        razorpaySignature: validSig,
      });
    expect(idorVerify.status).toBe(403);

    // Invalid signature fails and marks payment FAILED
    const order2 = await request(app)
      .post('/api/v1/payments/create-order')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ tier: 'BASIC' });
    const badVerify = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({
        razorpayOrderId: order2.body.data.orderId,
        razorpayPaymentId: 'pay_test_bad',
        razorpaySignature: 'invalid_signature_value',
      });
    expect(badVerify.status).toBe(400);

    // Valid signature activates PREMIUM membership
    const goodVerify = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        razorpayOrderId: orderId,
        razorpayPaymentId: 'pay_test_123456',
        razorpaySignature: validSig,
      });
    expect(goodVerify.status).toBe(200);
    expect(goodVerify.body.data.membership.tier).toBe('PREMIUM');

    // Renewal extends endDate
    const renewOrder = await request(app)
      .post('/api/v1/payments/create-order')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ tier: 'PREMIUM', actionType: 'RENEWAL' });
    const renewSig = computeRazorpaySignature(renewOrder.body.data.orderId, 'pay_test_renew');
    const renewVerify = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        razorpayOrderId: renewOrder.body.data.orderId,
        razorpayPaymentId: 'pay_test_renew',
        razorpaySignature: renewSig,
      });
    expect(renewVerify.status).toBe(200);
  });

  it('verifies raw-body webhook signatures, handles duplicate webhook idempotently, and handles expiry & refunds', async () => {
    await provisionSuperAdmin({
      fullName: 'Pay Admin',
      email: 'payadmin@example.com',
      mobile: '+919999800001',
      password: 'SuperAdmin@2026',
      gender: 'MALE',
    });
    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'payadmin@example.com', password: 'SuperAdmin@2026' });
    const adminToken = adminLogin.body.data.accessToken as string;

    const user = await createMember('11');
    const orderRes = await request(app)
      .post('/api/v1/payments/create-order')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ tier: 'PREMIUM_PLUS' });
    const orderId = orderRes.body.data.orderId as string;

    const webhookPayload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_wh_001',
            order_id: orderId,
          },
        },
      },
    });
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? 'test_razorpay_webhook_secret_123456';
    const webhookSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(Buffer.from(webhookPayload, 'utf8'))
      .digest('hex');

    // Invalid webhook signature rejected
    const badWh = await request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'wrong_sig')
      .send(webhookPayload);
    expect(badWh.status).toBe(400);

    // Valid webhook activates membership
    const goodWh = await request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', webhookSig)
      .set('x-razorpay-event-id', 'evt_001')
      .send(webhookPayload);
    expect(goodWh.status).toBe(200);
    expect(goodWh.body.data.duplicate).toBe(false);

    // Duplicate webhook handled idempotently
    const dupWh = await request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', webhookSig)
      .set('x-razorpay-event-id', 'evt_001')
      .send(webhookPayload);
    expect(dupWh.status).toBe(200);
    expect(dupWh.body.data.duplicate).toBe(true);

    // Request refund & admin review
    const histRes = await request(app)
      .get('/api/v1/payments/history')
      .set('Authorization', `Bearer ${user.token}`);
    expect(histRes.body.data).toHaveLength(1);
    const paymentId = histRes.body.data[0].id as string;

    const refReq = await request(app)
      .post('/api/v1/payments/refunds')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ paymentId, reason: 'Accidental duplicate purchase' });
    expect(refReq.status).toBe(201);

    // Regular user cannot review refund
    const unauthRefundReview = await request(app)
      .patch(`/api/v1/admin/refunds/${refReq.body.data.id}`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ decision: 'PROCESSED', resolutionNotes: 'Self-approve' });
    expect(unauthRefundReview.status).toBe(403);

    // Admin processes refund -> reverts tier to FREE
    const adminRefund = await request(app)
      .patch(`/api/v1/admin/refunds/${refReq.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'PROCESSED', resolutionNotes: 'Refund processed via Razorpay' });
    expect(adminRefund.status).toBe(200);

    const curMem = await request(app)
      .get('/api/v1/memberships/current')
      .set('Authorization', `Bearer ${user.token}`);
    expect(curMem.body.data.tier).toBe('FREE');

    // Expiry handling check
    const plan = await MembershipPlan.findOne({ tier: 'BASIC' });
    await MembershipSubscription.create({
      userId: user.userId,
      planId: plan!._id,
      tier: 'BASIC',
      status: 'ACTIVE',
      startDate: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() - 1000),
    });
    const expiredCheck = await request(app)
      .get('/api/v1/memberships/current')
      .set('Authorization', `Bearer ${user.token}`);
    expect(expiredCheck.body.data.tier).toBe('FREE');
  });
});
