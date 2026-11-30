import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from '../app';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { Profile, User } from '../models';

let mongoServer: MongoMemoryServer;

const registerUserPayload = (suffix: string) => ({
  fullName: `Member ${suffix}`,
  email: `member${suffix}@example.com`,
  mobile: `+9198765432${suffix.padStart(2, '0')}`,
  password: 'StrongPassword@2026',
  gender: 'FEMALE' as const,
});

// Valid minimal JPEG and PNG magic-byte buffers
const VALID_JPEG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const SPOOFED_BUFFER = Buffer.from('not-actually-an-image-payload');

describe('Phase 5: Multi-Step Registration Wizard API', () => {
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

  it('requires authentication for all registration endpoints', async () => {
    const resStart = await request(app).post('/api/v1/registration/start');
    expect(resStart.status).toBe(401);

    const resStatus = await request(app).get('/api/v1/registration/status');
    expect(resStatus.status).toBe(401);

    const resSave = await request(app).patch('/api/v1/registration/save-progress').send({});
    expect(resSave.status).toBe(401);
  });

  it('saves steps 2-6, calculates age, prevents mass assignment, and submits with consent', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send(registerUserPayload('01'));
    const token = reg.body.data.accessToken;

    const startRes = await request(app)
      .post('/api/v1/registration/start')
      .set('Authorization', `Bearer ${token}`);
    expect(startRes.status).toBe(200);
    expect(startRes.body.data.registrationStep).toBe(2);

    // Step 2 + mass assignment attempt
    const step2Res = await request(app)
      .patch('/api/v1/registration/save-progress')
      .set('Authorization', `Bearer ${token}`)
      .send({
        step: 2,
        data: {
          dateOfBirth: '1997-05-15',
          heightCm: 164,
          maritalStatus: 'NEVER_MARRIED',
          religion: 'Hindu',
          caste: 'Mudaliar',
          motherTongue: 'Tamil',
          nativePlace: 'Madurai',
          nativeDistrict: 'Madurai',
          country: 'India',
          state: 'Tamil Nadu',
          city: 'Chennai',
          approvalStatus: 'APPROVED',
          membershipTier: 'PREMIUM_PLUS',
          role: 'SUPER_ADMIN',
        },
      });
    expect(step2Res.status).toBe(200);
    expect(step2Res.body.data.personalDetails.age).toBeGreaterThanOrEqual(28);
    expect(step2Res.body.data.approvalStatus).toBe('PENDING');

    // Step 3
    const step3Res = await request(app)
      .patch('/api/v1/registration/save-progress')
      .set('Authorization', `Bearer ${token}`)
      .send({
        step: 3,
        data: {
          educationLevel: 'Masters',
          education: 'M.Tech Computer Science',
          occupation: 'Software Architect',
          annualIncomeInr: 2400000,
        },
      });
    expect(step3Res.status).toBe(200);

    // Step 4
    const step4Res = await request(app)
      .patch('/api/v1/registration/save-progress')
      .set('Authorization', `Bearer ${token}`)
      .send({
        step: 4,
        data: {
          fatherOccupation: 'Retired Professor',
          motherOccupation: 'Homemaker',
          brothersCount: 1,
          sistersCount: 0,
          familyType: 'NUCLEAR',
          familyStatus: 'UPPER_MIDDLE',
        },
      });
    expect(step4Res.status).toBe(200);

    // Step 5
    const step5Res = await request(app)
      .patch('/api/v1/registration/save-progress')
      .set('Authorization', `Bearer ${token}`)
      .send({
        step: 5,
        data: {
          rasi: 'SIMHA',
          nakshatra: 'MAGAM',
          dosham: 'NONE',
          birthDate: '1997-05-15',
          birthTime: '06:45 AM',
          birthPlace: 'Madurai',
        },
      });
    expect(step5Res.status).toBe(200);

    // Step 6
    const step6Res = await request(app)
      .patch('/api/v1/registration/save-progress')
      .set('Authorization', `Bearer ${token}`)
      .send({
        step: 6,
        data: {
          ageRange: { min: 27, max: 33 },
          heightRangeCm: { min: 168, max: 185 },
          maritalStatuses: ['NEVER_MARRIED'],
          religions: ['Hindu'],
          motherTongues: ['Tamil'],
          doshamPreference: 'ANY',
        },
      });
    expect(step6Res.status).toBe(200);
    expect(step6Res.body.data.profileCompletion).toBe(90);

    // Submit without consent must fail
    const badSubmit = await request(app)
      .post('/api/v1/registration/submit')
      .set('Authorization', `Bearer ${token}`)
      .send({ acceptTerms: false });
    expect(badSubmit.status).toBe(400);

    // Submit with consent succeeds
    const goodSubmit = await request(app)
      .post('/api/v1/registration/submit')
      .set('Authorization', `Bearer ${token}`)
      .send({ acceptTerms: true });
    expect(goodSubmit.status).toBe(200);
    expect(goodSubmit.body.data.registrationCompleted).toBe(true);
    expect(goodSubmit.body.data.approvalStatus).toBe('PENDING');

    const dbUser = await User.findById(reg.body.data.user.id);
    expect(dbUser?.role).toBe('USER');
  });

  it('validates image signatures, supports reorder/delete, and blocks IDOR photo deletion', async () => {
    const regA = await request(app).post('/api/v1/auth/register').send(registerUserPayload('11'));
    const tokenA = regA.body.data.accessToken;
    await request(app).post('/api/v1/registration/start').set('Authorization', `Bearer ${tokenA}`);

    const regB = await request(app).post('/api/v1/auth/register').send(registerUserPayload('12'));
    const tokenB = regB.body.data.accessToken;
    await request(app).post('/api/v1/registration/start').set('Authorization', `Bearer ${tokenB}`);

    // Spoofed file signature must be rejected
    const spoofRes = await request(app)
      .post('/api/v1/registration/upload-photo')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('photo', SPOOFED_BUFFER, { filename: 'fake.jpg', contentType: 'image/jpeg' });
    expect(spoofRes.status).toBe(400);

    // Valid JPEG + PNG uploads succeed
    const up1 = await request(app)
      .post('/api/v1/registration/upload-photo')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('photo', VALID_JPEG_BUFFER, { filename: 'p1.jpg', contentType: 'image/jpeg' });
    expect(up1.status).toBe(201);
    expect(up1.body.data.photos).toHaveLength(1);
    expect(up1.body.data.photos[0].isPrimary).toBe(true);

    const up2 = await request(app)
      .post('/api/v1/registration/upload-photo')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('photo', VALID_PNG_BUFFER, { filename: 'p2.png', contentType: 'image/png' });
    expect(up2.status).toBe(201);
    expect(up2.body.data.photos).toHaveLength(2);

    const id1 = up2.body.data.photos[0].publicId;
    const id2 = up2.body.data.photos[1].publicId;

    // Reorder photos
    const reorderRes = await request(app)
      .patch('/api/v1/registration/reorder-photos')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ publicIds: [id2, id1] });
    expect(reorderRes.status).toBe(200);
    expect(reorderRes.body.data.photos[0].publicId).toBe(id2);
    expect(reorderRes.body.data.photos[0].isPrimary).toBe(true);

    // IDOR: User B cannot delete User A's photo
    const idorDelete = await request(app)
      .delete(`/api/v1/registration/photo/${encodeURIComponent(id2)}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(idorDelete.status).toBe(404);

    // User A can delete own photo
    const ownDelete = await request(app)
      .delete(`/api/v1/registration/photo/${encodeURIComponent(id2)}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(ownDelete.status).toBe(200);
    expect(ownDelete.body.data.photos).toHaveLength(1);
  });
});
