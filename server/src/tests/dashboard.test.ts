import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from '../app';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { Profile, User } from '../models';

let mongoServer: MongoMemoryServer;

const createMember = async (suffix: string) => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({
      fullName: `Dash User ${suffix}`,
      email: `dash${suffix}@example.com`,
      mobile: `+9198765000${suffix.padStart(2, '0')}`,
      password: 'StrongPassword@2026',
      gender: 'FEMALE',
    });
  return res.body.data.accessToken as string;
};

describe('Phase 6: User Dashboard & Profile Management APIs', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([User.syncIndexes(), Profile.syncIndexes()]);
  }, 60000);

  afterEach(async () => {
    const collections = mongoose.connection.collections;
    await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) await mongoServer.stop();
  });

  it('rejects unauthenticated access to all dashboard APIs', async () => {
    const endpoints = [
      ['get', '/api/v1/profiles/me'],
      ['patch', '/api/v1/profiles/me'],
      ['get', '/api/v1/preferences/me'],
      ['patch', '/api/v1/preferences/me'],
      ['get', '/api/v1/horoscope/me'],
      ['patch', '/api/v1/horoscope/me'],
      ['get', '/api/v1/users/me/settings'],
      ['patch', '/api/v1/users/me/settings'],
    ] as const;

    for (const [method, url] of endpoints) {
      const res = await request(app)[method](url);
      expect(res.status).toBe(401);
    }
  });

  it('retrieves and updates own profile, rejects mass assignment, and never exposes sensitive fields', async () => {
    const token = await createMember('01');

    const getRes = await request(app)
      .get('/api/v1/profiles/me')
      .set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.matrimonyId).toMatch(/^TM\d{4}\d{5}$/);
    expect(getRes.body.data.passwordHash).toBeUndefined();
    expect(getRes.body.data.refreshTokens).toBeUndefined();

    // Strict validation rejects mass-assignment fields like approvalStatus or membershipTier
    const badPatch = await request(app)
      .patch('/api/v1/profiles/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ approvalStatus: 'APPROVED', membershipTier: 'PREMIUM_PLUS' });
    expect(badPatch.status).toBe(400);

    const goodPatch = await request(app)
      .patch('/api/v1/profiles/me')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Ananya Krishnan',
        occupation: 'Senior Architect',
        aboutMe: 'Family-oriented and passionate about classical music.',
      });
    expect(goodPatch.status).toBe(200);
    expect(goodPatch.body.data.fullName).toBe('Ananya Krishnan');
    expect(goodPatch.body.data.occupation).toBe('Senior Architect');
    expect(goodPatch.body.data.approvalStatus).toBe('PENDING');
    expect(goodPatch.body.data.membershipTier).toBe('FREE');
  });

  it('updates partner preferences, horoscope, privacy settings, and handles deactivation', async () => {
    const tokenA = await createMember('02');
    const tokenB = await createMember('03');

    // Preferences update
    const prefRes = await request(app)
      .patch('/api/v1/preferences/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        ageRange: { min: 26, max: 32 },
        heightRangeCm: { min: 165, max: 185 },
        maritalStatuses: ['NEVER_MARRIED'],
        religions: ['Hindu'],
        motherTongues: ['Tamil'],
        doshamPreference: 'NO',
      });
    expect(prefRes.status).toBe(200);
    expect(prefRes.body.data.doshamPreference).toBe('NO');

    // Horoscope update
    const horoRes = await request(app)
      .patch('/api/v1/horoscope/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        rasi: 'THULA',
        nakshatra: 'SWATHI',
        dosham: 'NONE',
        birthDate: '1998-04-12',
        birthTime: '07:15 AM',
        birthPlace: 'Coimbatore',
      });
    expect(horoRes.status).toBe(200);
    expect(horoRes.body.data.rasi).toBe('THULA');

    // Ownership isolation: User B's horoscope is still null
    const userBHoro = await request(app)
      .get('/api/v1/horoscope/me')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(userBHoro.status).toBe(200);
    expect(userBHoro.body.data).toBeNull();

    // Privacy settings update
    const settingsRes = await request(app)
      .patch('/api/v1/users/me/settings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        profileVisibility: 'HIDDEN',
        showPhotosToAll: false,
        discoverableInSearch: false,
      });
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.data.privacySettings.profileVisibility).toBe('HIDDEN');

    // Account deactivation revokes access
    const deactRes = await request(app)
      .post('/api/v1/users/me/deactivate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ reason: 'Found a match' });
    expect(deactRes.status).toBe(200);

    const postDeact = await request(app)
      .get('/api/v1/profiles/me')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(postDeact.status).toBe(401);
  });
});
