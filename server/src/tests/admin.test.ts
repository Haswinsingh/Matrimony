import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from '../app';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { AdminLog, Profile, ProfileReport, User } from '../models';
import { provisionSuperAdmin } from '../scripts/provisionSuperAdmin';

let mongoServer: MongoMemoryServer;

async function loginAs(identifier: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ identifier, password });
  return res.body.data.accessToken as string;
}

describe('Phase 9: Admin Dashboard, Approvals, Verification & Audit Immutability', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([
      User.syncIndexes(),
      Profile.syncIndexes(),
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

  it('blocks regular USER from admin endpoints and restricts /administrators to SUPER_ADMIN', async () => {
    await provisionSuperAdmin({
      fullName: 'Chief Admin',
      email: 'chief@example.com',
      mobile: '+919999900001',
      password: 'SuperAdmin@2026',
      gender: 'MALE',
    });
    const superToken = await loginAs('chief@example.com', 'SuperAdmin@2026');

    const regUser = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Normal Member',
      email: 'normal@example.com',
      mobile: '+919888800001',
      password: 'MemberPassword@2026',
      gender: 'FEMALE',
    });
    const userToken = regUser.body.data.accessToken as string;

    // Regular user denied
    const userDashboard = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${userToken}`);
    expect(userDashboard.status).toBe(403);

    // SUPER_ADMIN provisions an ADMIN
    const createAdminRes = await request(app)
      .post('/api/v1/admin/administrators')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        fullName: 'Moderator One',
        email: 'mod1@example.com',
        mobile: '+919999900002',
        password: 'AdminPassword@2026',
        gender: 'FEMALE',
      });
    expect(createAdminRes.status).toBe(201);
    expect(createAdminRes.body.data.role).toBe('ADMIN');

    const adminToken = await loginAs('mod1@example.com', 'AdminPassword@2026');

    // ADMIN can access /dashboard, but CANNOT access /administrators
    const adminDash = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDash.status).toBe(200);

    const adminPrivilegeEscalation = await request(app)
      .get('/api/v1/admin/administrators')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminPrivilegeEscalation.status).toBe(403);
  });

  it('handles approval, rejection, verification, suspension/restoration, report resolution, and immutable logs', async () => {
    await provisionSuperAdmin({
      fullName: 'Chief Admin',
      email: 'chief2@example.com',
      mobile: '+919999900011',
      password: 'SuperAdmin@2026',
      gender: 'MALE',
    });
    const superToken = await loginAs('chief2@example.com', 'SuperAdmin@2026');

    const regA = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Member A',
      email: 'membera@example.com',
      mobile: '+919888800011',
      password: 'MemberPassword@2026',
      gender: 'FEMALE',
    });
    const userIdA = regA.body.data.user.id as string;
    const tokenA = regA.body.data.accessToken as string;

    const regB = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Member B',
      email: 'memberb@example.com',
      mobile: '+919888800012',
      password: 'MemberPassword@2026',
      gender: 'MALE',
    });
    const userIdB = regB.body.data.user.id as string;

    await Profile.create({
      userId: userIdA,
      matrimonyId: regA.body.data.user.matrimonyId,
      gender: 'FEMALE',
      fullName: 'Member A',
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
      approvalStatus: 'PENDING',
    });

    await Profile.create({
      userId: userIdB,
      matrimonyId: regB.body.data.user.matrimonyId,
      gender: 'MALE',
      fullName: 'Member B',
      age: 29,
      heightCm: 175,
      maritalStatus: 'NEVER_MARRIED',
      religion: 'Hindu',
      caste: 'Mudaliar',
      motherTongue: 'Tamil',
      nativePlace: 'Madurai',
      nativeDistrict: 'Madurai',
      currentLocation: { city: 'Madurai', state: 'Tamil Nadu', country: 'India' },
      education: 'MBA',
      occupation: 'Manager',
      approvalStatus: 'PENDING',
    });

    // Reject Member B (requires reason)
    const rejectNoReason = await request(app)
      .patch(`/api/v1/admin/approvals/${userIdB}`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ decision: 'REJECTED' });
    expect(rejectNoReason.status).toBe(400);

    const rejectB = await request(app)
      .patch(`/api/v1/admin/approvals/${userIdB}`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ decision: 'REJECTED', reason: 'Incomplete family details' });
    expect(rejectB.status).toBe(200);
    expect(rejectB.body.data.approvalStatus).toBe('REJECTED');

    // Approve & manually verify Member A
    const approveA = await request(app)
      .patch(`/api/v1/admin/approvals/${userIdA}`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ decision: 'APPROVED', internalNote: 'Looks good' });
    expect(approveA.status).toBe(200);

    const verifyA = await request(app)
      .patch(`/api/v1/admin/verification/${userIdA}`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ evidence: 'Phone call & profile check completed' });
    expect(verifyA.status).toBe(200);
    expect(verifyA.body.data.isVerified).toBe(true);

    // Suspend and restore Member A
    const suspendA = await request(app)
      .patch(`/api/v1/admin/members/${userIdA}/status`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ action: 'SUSPEND', reason: 'Policy check' });
    expect(suspendA.status).toBe(200);
    expect(suspendA.body.data.isSuspended).toBe(true);

    const restoreA = await request(app)
      .patch(`/api/v1/admin/members/${userIdA}/status`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ action: 'RESTORE', reason: 'Cleared' });
    expect(restoreA.status).toBe(200);
    expect(restoreA.body.data.isSuspended).toBe(false);

    // Report Member B and resolve via Admin
    const repRes = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ reportedUserId: userIdB, reason: 'OTHER', details: 'Check profile' });
    expect(repRes.status).toBe(201);

    const resolveRes = await request(app)
      .patch(`/api/v1/admin/reports/${repRes.body.data.id}`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ status: 'REVIEWED', resolutionNotes: 'Reviewed and noted' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.status).toBe('REVIEWED');

    // Audit logs recorded & immutable
    const logsRes = await request(app)
      .get('/api/v1/admin/logs')
      .set('Authorization', `Bearer ${superToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.length).toBeGreaterThanOrEqual(5);

    await expect(
      AdminLog.updateOne({}, { $set: { action: 'TAMPERED' } }),
    ).rejects.toThrow(/immutable/i);
    await expect(AdminLog.deleteMany({})).rejects.toThrow(/immutable/i);
  });
});
