import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from '../app';
import { connectDatabase, disconnectDatabase } from '../config/database';
import {
  Block,
  Interest,
  Notification,
  PartnerPreferences,
  Profile,
  ProfileReport,
  Shortlist,
  User,
} from '../models';

let mongoServer: MongoMemoryServer;

async function createSeededMember(opts: {
  suffix: string;
  gender: 'MALE' | 'FEMALE';
  age: number;
  city: string;
  caste: string;
  income: number;
  approved?: boolean;
}) {
  const reg = await request(app)
    .post('/api/v1/auth/register')
    .send({
      fullName: `Member ${opts.suffix}`,
      email: `disc${opts.suffix}@example.com`,
      mobile: `+9198766000${opts.suffix.padStart(2, '0')}`,
      password: 'StrongPassword@2026',
      gender: opts.gender,
    });

  const token = reg.body.data.accessToken as string;
  const userId = reg.body.data.user.id as string;
  const matrimonyId = reg.body.data.user.matrimonyId as string;

  await Profile.create({
    userId,
    matrimonyId,
    gender: opts.gender,
    fullName: `Member ${opts.suffix}`,
    age: opts.age,
    heightCm: 170,
    maritalStatus: 'NEVER_MARRIED',
    religion: 'Hindu',
    caste: opts.caste,
    motherTongue: 'Tamil',
    nativePlace: opts.city,
    nativeDistrict: opts.city,
    currentLocation: { city: opts.city, state: 'Tamil Nadu', country: 'India' },
    education: 'B.E.',
    occupation: 'Engineer',
    annualIncomeInr: opts.income,
    approvalStatus: opts.approved === false ? 'PENDING' : 'APPROVED',
  });

  return { token, userId, matrimonyId };
}

describe('Phase 7: Partner Search, Matching & Interactions', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([
      User.syncIndexes(),
      Profile.syncIndexes(),
      Shortlist.syncIndexes(),
      Interest.syncIndexes(),
      Block.syncIndexes(),
      ProfileReport.syncIndexes(),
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

  it('requires auth for discovery endpoints', async () => {
    const res = await request(app).get('/api/v1/search');
    expect(res.status).toBe(401);

    const matchRes = await request(app).get('/api/v1/matches');
    expect(matchRes.status).toBe(401);
  });

  it('filters approved profiles, excludes self, sorts, and paginates', async () => {
    const viewer = await createSeededMember({
      suffix: '01',
      gender: 'MALE',
      age: 29,
      city: 'Chennai',
      caste: 'Mudaliar',
      income: 1500000,
    });
    const m1 = await createSeededMember({
      suffix: '02',
      gender: 'FEMALE',
      age: 25,
      city: 'Chennai',
      caste: 'Mudaliar',
      income: 1200000,
    });
    const m2 = await createSeededMember({
      suffix: '03',
      gender: 'FEMALE',
      age: 27,
      city: 'Coimbatore',
      caste: 'Gounder',
      income: 1800000,
    });
    await createSeededMember({
      suffix: '04',
      gender: 'FEMALE',
      age: 26,
      city: 'Chennai',
      caste: 'Mudaliar',
      income: 1000000,
      approved: false, // PENDING — must never appear
    });

    const res = await request(app)
      .get('/api/v1/search?gender=FEMALE&sort=age_asc&limit=1&page=1')
      .set('Authorization', `Bearer ${viewer.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].matrimonyId).toBe(m1.matrimonyId);
    expect(res.body.meta.total).toBe(2);
    expect(res.body.meta.totalPages).toBe(2);

    const page2 = await request(app)
      .get('/api/v1/search?gender=FEMALE&sort=age_asc&limit=1&page=2')
      .set('Authorization', `Bearer ${viewer.token}`);
    expect(page2.body.data[0].matrimonyId).toBe(m2.matrimonyId);
  });

  it('computes weighted match scores and enforces private contact authorization', async () => {
    const viewer = await createSeededMember({
      suffix: '11',
      gender: 'MALE',
      age: 30,
      city: 'Chennai',
      caste: 'Mudaliar',
      income: 2000000,
    });
    await PartnerPreferences.create({
      userId: viewer.userId,
      ageRange: { min: 24, max: 28 },
      heightRangeCm: { min: 155, max: 175 },
      maritalStatuses: ['NEVER_MARRIED'],
      religions: ['Hindu'],
      castes: ['Mudaliar'],
      locations: ['Chennai'],
    });

    const candidate = await createSeededMember({
      suffix: '12',
      gender: 'FEMALE',
      age: 26,
      city: 'Chennai',
      caste: 'Mudaliar',
      income: 1400000,
    });

    const matchesRes = await request(app)
      .get('/api/v1/matches')
      .set('Authorization', `Bearer ${viewer.token}`);
    expect(matchesRes.status).toBe(200);
    expect(matchesRes.body.data).toHaveLength(1);
    expect(matchesRes.body.data[0].match.matchPercentage).toBeGreaterThanOrEqual(80);

    // Before interest acceptance, privateContact must NOT be exposed
    const beforeDetails = await request(app)
      .get(`/api/v1/profiles/${candidate.userId}`)
      .set('Authorization', `Bearer ${viewer.token}`);
    expect(beforeDetails.status).toBe(200);
    expect(beforeDetails.body.data.privateContact).toBeUndefined();
  });

  it('handles shortlist duplicate prevention, interest workflow, IDOR, block, and report', async () => {
    const userA = await createSeededMember({
      suffix: '21',
      gender: 'MALE',
      age: 29,
      city: 'Chennai',
      caste: 'Mudaliar',
      income: 1500000,
    });
    const userB = await createSeededMember({
      suffix: '22',
      gender: 'FEMALE',
      age: 26,
      city: 'Chennai',
      caste: 'Mudaliar',
      income: 1200000,
    });
    const userC = await createSeededMember({
      suffix: '23',
      gender: 'MALE',
      age: 31,
      city: 'Madurai',
      caste: 'Mudaliar',
      income: 1100000,
    });

    // Shortlist & duplicate check
    const sl1 = await request(app)
      .post('/api/v1/shortlists')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ targetUserId: userB.userId });
    expect(sl1.status).toBe(201);

    const slDup = await request(app)
      .post('/api/v1/shortlists')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ targetUserId: userB.userId });
    expect(slDup.status).toBe(409);

    // Send interest & IDOR respond check
    const intRes = await request(app)
      .post('/api/v1/interests')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ receiverId: userB.userId });
    expect(intRes.status).toBe(201);
    const interestId = intRes.body.data.id as string;

    // User C cannot respond to User B's interest
    const idorRespond = await request(app)
      .patch(`/api/v1/interests/${interestId}/respond`)
      .set('Authorization', `Bearer ${userC.token}`)
      .send({ decision: 'ACCEPTED' });
    expect(idorRespond.status).toBe(403);

    // User B accepts interest -> unlocks authorized contact & sends notification
    const acceptRes = await request(app)
      .patch(`/api/v1/interests/${interestId}/respond`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ decision: 'ACCEPTED' });
    expect(acceptRes.status).toBe(200);

    const notifications = await Notification.find({ userId: userA.userId });
    expect(notifications.some((n) => n.type === 'INTEREST_ACCEPTED')).toBe(true);

    const afterDetails = await request(app)
      .get(`/api/v1/profiles/${userB.userId}`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(afterDetails.body.data.privateContact.primaryEmail).toBe('disc22@example.com');

    // Report userC
    const repRes = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ reportedUserId: userC.userId, reason: 'FAKE_PROFILE', details: 'Suspicious info' });
    expect(repRes.status).toBe(201);

    // Block userC -> blocks profile view & interest sending
    const blockRes = await request(app)
      .post('/api/v1/blocks')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ targetUserId: userC.userId });
    expect(blockRes.status).toBe(201);

    const blockedInterest = await request(app)
      .post('/api/v1/interests')
      .set('Authorization', `Bearer ${userC.token}`)
      .send({ receiverId: userA.userId });
    expect(blockedInterest.status).toBe(403);
  });
});
