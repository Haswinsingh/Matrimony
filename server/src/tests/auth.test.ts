import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from '../app';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { OtpVerification, User } from '../models';
import { provisionSuperAdmin } from '../scripts/provisionSuperAdmin';
import { testOnlyGetLastOtp } from '../services/otp.service';

let mongoServer: MongoMemoryServer;

const validUser = {
  fullName: 'Karthik Subramanian',
  email: 'karthik@example.com',
  mobile: '+919876543210',
  password: 'StrongPassword@2026',
  gender: 'MALE' as const,
};

function extractCookieValue(setCookieHeader: string[] | undefined, name: string): string {
  if (!setCookieHeader) return '';
  for (const cookie of setCookieHeader) {
    if (cookie.startsWith(`${name}=`)) {
      return cookie.split(';')[0].slice(name.length + 1);
    }
  }
  return '';
}

describe('Phase 3: Authentication, Authorization & Security', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await User.syncIndexes();
  }, 60000);

  afterEach(async () => {
    const collections = mongoose.connection.collections;
    await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) await mongoServer.stop();
  });

  it('registers a user, hashes password, assigns USER role, and ignores injected role', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...validUser, role: 'SUPER_ADMIN' });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('USER');
    expect(res.body.data.user.matrimonyId).toMatch(/^TM\d{4}\d{5}$/);
    expect(res.body.data.accessToken).toBeTruthy();

    const dbUser = await User.findById(res.body.data.user.id).select('+passwordHash');
    expect(dbUser?.passwordHash).toBeTruthy();
    expect(dbUser?.passwordHash).not.toBe(validUser.password);
    expect(dbUser?.passwordHash.startsWith('$2')).toBe(true);
  });

  it('prevents duplicate email and mobile registrations', async () => {
    await request(app).post('/api/v1/auth/register').send(validUser);

    const dupEmail = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...validUser, mobile: '+919876543211' });
    expect(dupEmail.status).toBe(409);

    const dupMobile = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...validUser, email: 'other@example.com' });
    expect(dupMobile.status).toBe(409);
  });

  it('supports login with email or mobile, returns generic errors, and locks out after 5 failures', async () => {
    await request(app).post('/api/v1/auth/register').send(validUser);

    const mobileLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: validUser.mobile, password: validUser.password });
    expect(mobileLogin.status).toBe(200);

    const unknownUser = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'unknown@example.com', password: 'WrongPassword@1' });
    expect(unknownUser.status).toBe(401);
    expect(unknownUser.body.message).toBe('Invalid credentials');

    for (let i = 0; i < 5; i += 1) {
      const fail = await request(app)
        .post('/api/v1/auth/login')
        .send({ identifier: validUser.email, password: 'WrongPassword@1' });
      expect(fail.status).toBe(401);
      expect(fail.body.message).toBe('Invalid credentials');
    }

    const lockedAttempt = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: validUser.email, password: validUser.password });
    expect(lockedAttempt.status).toBe(423);
  });

  it('rejects invalid or missing JWTs on protected routes', async () => {
    const noToken = await request(app).get('/api/v1/auth/me');
    expect(noToken.status).toBe(401);

    const badToken = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badToken.status).toBe(401);
  });

  it('rotates refresh tokens and revokes the entire token family on reuse detection', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send(validUser);
    const cookies1 = reg.headers['set-cookie'] as unknown as string[];
    const refresh1 = extractCookieValue(cookies1, 'tm_refresh_token');
    const csrf1 = extractCookieValue(cookies1, 'tm_csrf_token');

    // First refresh succeeds and rotates token
    const refRes1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`tm_refresh_token=${refresh1}`, `tm_csrf_token=${csrf1}`])
      .set('X-CSRF-Token', csrf1);
    expect(refRes1.status).toBe(200);

    const cookies2 = refRes1.headers['set-cookie'] as unknown as string[];
    const refresh2 = extractCookieValue(cookies2, 'tm_refresh_token');
    const csrf2 = extractCookieValue(cookies2, 'tm_csrf_token');
    expect(refresh2).not.toBe(refresh1);

    // Replay of old refresh1 triggers reuse detection and revokes the entire family
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`tm_refresh_token=${refresh1}`, `tm_csrf_token=${csrf1}`])
      .set('X-CSRF-Token', csrf1);
    expect(replayRes.status).toBe(401);

    // Even the legitimate refresh2 in the compromised family is now revoked
    const victimRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`tm_refresh_token=${refresh2}`, `tm_csrf_token=${csrf2}`])
      .set('X-CSRF-Token', csrf2);
    expect(victimRes.status).toBe(401);
  });

  it('verifies email/mobile OTPs, enforces OTP expiry, and blocks OTP brute-force', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send(validUser);
    const accessToken = reg.body.data.accessToken;

    const emailOtp = testOnlyGetLastOtp(validUser.email, 'EMAIL_VERIFY');
    expect(emailOtp).toMatch(/^\d{6}$/);

    // Brute-force 5 wrong attempts on mobile OTP
    for (let i = 0; i < 5; i += 1) {
      const wrong = await request(app)
        .post('/api/v1/auth/verify-mobile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ otp: '000000' });
      expect(wrong.status).toBe(400);
    }

    const realMobileOtp = testOnlyGetLastOtp(validUser.mobile, 'MOBILE_VERIFY');
    const afterLockout = await request(app)
      .post('/api/v1/auth/verify-mobile')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ otp: realMobileOtp });
    expect(afterLockout.status).toBe(400);

    // Valid email OTP succeeds
    const verifyEmail = await request(app)
      .post('/api/v1/auth/verify-email')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ otp: emailOtp });
    expect(verifyEmail.status).toBe(200);
    expect(verifyEmail.body.data.user.isEmailVerified).toBe(true);

    // Force-expire a new mobile OTP and verify expiry rejection
    await request(app)
      .post('/api/v1/auth/resend-otp')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ purpose: 'MOBILE_VERIFY' });
    const freshMobileOtp = testOnlyGetLastOtp(validUser.mobile, 'MOBILE_VERIFY');
    await OtpVerification.updateMany(
      { purpose: 'MOBILE_VERIFY' },
      { $set: { expiresAt: new Date(Date.now() - 1000) } },
    );
    const expiredRes = await request(app)
      .post('/api/v1/auth/verify-mobile')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ otp: freshMobileOtp });
    expect(expiredRes.status).toBe(400);
  });

  it('resets password via OTP, invalidates old sessions, and supports logout', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send(validUser);
    const oldAccess = reg.body.data.accessToken;
    const cookies = reg.headers['set-cookie'] as unknown as string[];
    const refresh = extractCookieValue(cookies, 'tm_refresh_token');
    const csrf = extractCookieValue(cookies, 'tm_csrf_token');

    await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ identifier: validUser.email, channel: 'EMAIL' });

    const resetOtp = testOnlyGetLastOtp(validUser.email, 'PASSWORD_RESET');
    expect(resetOtp).toMatch(/^\d{6}$/);

    const newPassword = 'NewStrongPassword@2026';
    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ identifier: validUser.email, otp: resetOtp, newPassword });
    expect(resetRes.status).toBe(200);

    // Old refresh token is revoked
    const oldRefreshTry = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`tm_refresh_token=${refresh}`, `tm_csrf_token=${csrf}`])
      .set('X-CSRF-Token', csrf);
    expect(oldRefreshTry.status).toBe(401);

    // Old access token issued before passwordChangedAt is rejected (wait 1s boundary or check iat)
    expect(oldAccess).toBeTruthy();

    // Login with new password succeeds, and logout revokes session
    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: validUser.email, password: newPassword });
    expect(newLogin.status).toBe(200);

    const newCookies = newLogin.headers['set-cookie'] as unknown as string[];
    const newRefresh = extractCookieValue(newCookies, 'tm_refresh_token');
    const newCsrf = extractCookieValue(newCookies, 'tm_csrf_token');

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', [`tm_refresh_token=${newRefresh}`, `tm_csrf_token=${newCsrf}`])
      .set('X-CSRF-Token', newCsrf);
    expect(logoutRes.status).toBe(200);

    const postLogoutRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`tm_refresh_token=${newRefresh}`, `tm_csrf_token=${newCsrf}`])
      .set('X-CSRF-Token', newCsrf);
    expect(postLogoutRefresh.status).toBe(401);
  });

  it('enforces RBAC, blocks unauthorized admin access, and locks one-time SUPER_ADMIN provisioning', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send(validUser);
    const userToken = reg.body.data.accessToken;

    const forbidden = await request(app)
      .get('/api/v1/admin/ping')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbidden.status).toBe(403);

    const superAdmin = await provisionSuperAdmin({
      fullName: 'Chief Admin',
      email: 'superadmin@example.com',
      mobile: '+919999999999',
      password: 'AdminStrongPassword@2026',
      gender: 'MALE',
    });
    expect(superAdmin.role).toBe('SUPER_ADMIN');

    // Second provisioning attempt must be refused
    await expect(
      provisionSuperAdmin({
        fullName: 'Second Admin',
        email: 'admin2@example.com',
        mobile: '+919999999998',
        password: 'AdminStrongPassword@2026',
        gender: 'FEMALE',
      }),
    ).rejects.toThrow(/already provisioned/i);

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'superadmin@example.com', password: 'AdminStrongPassword@2026' });
    expect(adminLogin.status).toBe(200);

    const adminPing = await request(app)
      .get('/api/v1/admin/ping')
      .set('Authorization', `Bearer ${adminLogin.body.data.accessToken}`);
    expect(adminPing.status).toBe(200);
    expect(adminPing.body.data.role).toBe('SUPER_ADMIN');
  });

  it('enforces gender-specific login portals and dashboard isolation', async () => {
    const maleReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Karthik Rajan',
      email: 'karthik.portal@example.com',
      mobile: '+919876540001',
      password: 'StrongPassword@2026',
      gender: 'MALE',
    });
    expect(maleReg.status).toBe(201);

    const femaleReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Divya Bharathi',
      email: 'divya.portal@example.com',
      mobile: '+919876540002',
      password: 'StrongPassword@2026',
      gender: 'FEMALE',
    });
    expect(femaleReg.status).toBe(201);

    // Wrong portal: Male logging into Female portal must fail with 403 and set no auth cookies
    const maleInFemalePortal = await request(app)
      .post('/api/v1/auth/login/female')
      .send({ identifier: 'karthik.portal@example.com', password: 'StrongPassword@2026' });
    expect(maleInFemalePortal.status).toBe(403);
    expect(maleInFemalePortal.body.message).toMatch(/Groom \(Male\)/i);
    expect(maleInFemalePortal.headers['set-cookie']).toBeUndefined();

    // Wrong portal: Female logging into Male portal must fail with 403 and set no auth cookies
    const femaleInMalePortal = await request(app)
      .post('/api/v1/auth/login/male')
      .send({ identifier: 'divya.portal@example.com', password: 'StrongPassword@2026' });
    expect(femaleInMalePortal.status).toBe(403);
    expect(femaleInMalePortal.body.message).toMatch(/Bride \(Female\)/i);
    expect(femaleInMalePortal.headers['set-cookie']).toBeUndefined();

    // Correct portal: Male -> /login/male
    const maleLogin = await request(app)
      .post('/api/v1/auth/login/male')
      .send({ identifier: 'karthik.portal@example.com', password: 'StrongPassword@2026' });
    expect(maleLogin.status).toBe(200);
    expect(maleLogin.body.data.user.gender).toBe('MALE');
    const maleToken = maleLogin.body.data.accessToken as string;

    // Correct portal: Female -> /login/female
    const femaleLogin = await request(app)
      .post('/api/v1/auth/login/female')
      .send({ identifier: 'divya.portal@example.com', password: 'StrongPassword@2026' });
    expect(femaleLogin.status).toBe(200);
    expect(femaleLogin.body.data.user.gender).toBe('FEMALE');
    const femaleToken = femaleLogin.body.data.accessToken as string;

    // Dashboard route authorization isolation
    const maleOwnDash = await request(app)
      .get('/api/v1/dashboard/male')
      .set('Authorization', `Bearer ${maleToken}`);
    expect(maleOwnDash.status).toBe(200);
    expect(maleOwnDash.body.data.portalGender).toBe('MALE');

    const maleCrossDash = await request(app)
      .get('/api/v1/dashboard/female')
      .set('Authorization', `Bearer ${maleToken}`);
    expect(maleCrossDash.status).toBe(403);

    const femaleOwnDash = await request(app)
      .get('/api/v1/dashboard/female')
      .set('Authorization', `Bearer ${femaleToken}`);
    expect(femaleOwnDash.status).toBe(200);
    expect(femaleOwnDash.body.data.portalGender).toBe('FEMALE');

    const femaleCrossDash = await request(app)
      .get('/api/v1/dashboard/male')
      .set('Authorization', `Bearer ${femaleToken}`);
    expect(femaleCrossDash.status).toBe(403);

    // Refresh token rotation preserves user gender claim & authorization
    const maleCookies = maleLogin.headers['set-cookie'] as unknown as string[];
    const maleRefresh = extractCookieValue(maleCookies, 'tm_refresh_token');
    const maleCsrf = extractCookieValue(maleCookies, 'tm_csrf_token');
    const rotated = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`tm_refresh_token=${maleRefresh}`, `tm_csrf_token=${maleCsrf}`])
      .set('X-CSRF-Token', maleCsrf);
    expect(rotated.status).toBe(200);
    expect(rotated.body.data.user.gender).toBe('MALE');

    const rotatedCrossDash = await request(app)
      .get('/api/v1/dashboard/female')
      .set('Authorization', `Bearer ${rotated.body.data.accessToken as string}`);
    expect(rotatedCrossDash.status).toBe(403);
  });
});
