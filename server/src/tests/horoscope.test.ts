import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from '../app';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { HoroscopeDetails, Interest, Profile, User } from '../models';
import { evaluateTenPorutham } from '../services/porutham.service';

let mongoServer: MongoMemoryServer;

async function createUserWithProfile(opts: {
  suffix: string;
  gender: 'MALE' | 'FEMALE';
  showHoroscopeToAll?: boolean;
}) {
  const reg = await request(app)
    .post('/api/v1/auth/register')
    .send({
      fullName: `Horo User ${opts.suffix}`,
      email: `horo${opts.suffix}@example.com`,
      mobile: `+9198767000${opts.suffix.padStart(2, '0')}`,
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
    fullName: `Horo User ${opts.suffix}`,
    age: 27,
    heightCm: 168,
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
    privacySettings: {
      showPhotosToAll: true,
      showHoroscopeToAll: opts.showHoroscopeToAll ?? false,
      profileVisibility: 'MEMBERS_ONLY',
      contactVisibility: 'MUTUAL_ACCEPT_ONLY',
      discoverableInSearch: true,
    },
  });

  return { token, userId, matrimonyId };
}

describe('Phase 8: Tamil Horoscope & 10-Porutham Compatibility', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([User.syncIndexes(), Profile.syncIndexes(), HoroscopeDetails.syncIndexes()]);
  }, 60000);

  afterEach(async () => {
    const collections = mongoose.connection.collections;
    await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) await mongoServer.stop();
  });

  it('evaluates 10-Porutham rules and returns UNAVAILABLE when horoscope data is missing', () => {
    const missingReport = evaluateTenPorutham(null, { rasi: 'MESHA', nakshatra: 'ASHWINI' });
    expect(missingReport.status).toBe('UNAVAILABLE');
    expect(missingReport.missingInformation.length).toBeGreaterThan(0);

    const fullReport = evaluateTenPorutham(
      { rasi: 'RISHABA', nakshatra: 'ROHINI', dosham: 'NONE' },
      { rasi: 'KUMBHA', nakshatra: 'SATHAYAM', dosham: 'NONE' },
    );
    expect(fullReport.status).toBe('AVAILABLE');
    expect(fullReport.totalEvaluated).toBe(10);
    expect(fullReport.results).toHaveLength(10);
    expect(fullReport.disclaimer).toContain('not scientifically validated');
  });

  it('rejects invalid planetary positions and returns South Indian 12-house chart', async () => {
    const user = await createUserWithProfile({ suffix: '01', gender: 'FEMALE' });

    const invalidPlanetary = await request(app)
      .patch('/api/v1/horoscope/me')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        rasi: 'ROHINI', // invalid rasi
        nakshatra: 'ROHINI',
        birthDate: '1998-01-10',
        birthTime: '06:30 AM',
        birthPlace: 'Chennai',
        planetaryPositions: [{ planet: 'INVALID_PLANET', rasi: 'MESHA' }],
      });
    expect(invalidPlanetary.status).toBe(400);

    const validUpdate = await request(app)
      .patch('/api/v1/horoscope/me')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        rasi: 'RISHABA',
        nakshatra: 'ROHINI',
        lagnam: 'Simha',
        dosham: 'NONE',
        birthDate: '1998-01-10',
        birthTime: '06:30 AM',
        birthPlace: 'Chennai',
        planetaryPositions: [
          { planet: 'SURYAN', rasi: 'DHANUS' },
          { planet: 'GURU', rasi: 'MAKARA' },
        ],
      });
    expect(validUpdate.status).toBe(200);

    const chartRes = await request(app)
      .get('/api/v1/horoscope/chart')
      .set('Authorization', `Bearer ${user.token}`);
    expect(chartRes.status).toBe(200);
    expect(chartRes.body.data.houses).toHaveLength(12);
    const dhanusHouse = chartRes.body.data.houses.find(
      (h: { rasi: string }) => h.rasi === 'DHANUS',
    );
    expect(dhanusHouse.planets).toContain('SURYAN');
  });

  it('enforces horoscope privacy restrictions unless public or mutually accepted', async () => {
    const bride = await createUserWithProfile({ suffix: '11', gender: 'FEMALE' });
    const groom = await createUserWithProfile({
      suffix: '12',
      gender: 'MALE',
      showHoroscopeToAll: false,
    });

    await HoroscopeDetails.create({
      userId: bride.userId,
      rasi: 'RISHABA',
      nakshatra: 'ROHINI',
      dosham: 'NONE',
      birthDate: new Date('1998-01-10'),
      birthTime: '06:30 AM',
      birthPlace: 'Chennai',
      isPublic: false,
    });

    await HoroscopeDetails.create({
      userId: groom.userId,
      rasi: 'KUMBHA',
      nakshatra: 'SATHAYAM',
      dosham: 'NONE',
      birthDate: new Date('1995-05-15'),
      birthTime: '09:00 AM',
      birthPlace: 'Madurai',
      isPublic: false,
    });

    // Without mutual acceptance or public horoscope -> 403
    const denied = await request(app)
      .get(`/api/v1/horoscope/compatibility/${groom.matrimonyId}`)
      .set('Authorization', `Bearer ${bride.token}`);
    expect(denied.status).toBe(403);

    // After mutual ACCEPTED interest -> allowed, and private birthTime is NOT exposed
    await Interest.create({
      senderId: bride.userId,
      receiverId: groom.userId,
      status: 'ACCEPTED',
    });

    const allowed = await request(app)
      .get(`/api/v1/horoscope/compatibility/${groom.matrimonyId}`)
      .set('Authorization', `Bearer ${bride.token}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.porutham.status).toBe('AVAILABLE');
    expect(allowed.body.data.porutham.results).toHaveLength(10);
    expect(allowed.body.data.groomHoroscope.birthTime).toBeUndefined();
  });
});
