import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import app from '../app';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { MediaFile, Notification, NotificationPreference, User } from '../models';
import { sendEmailWithRetry } from '../services/email.service';
import { dispatchNotification } from '../services/notification.service';
import { sendSmsWithRetry } from '../services/sms.service';

let mongoServer: MongoMemoryServer;

const VALID_PDF_BUFFER = Buffer.from('%PDF-1.4\n%test-horoscope-doc\n1 0 obj\n<<>>\nendobj');
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const SPOOFED_BUFFER = Buffer.from('not-a-valid-binary');

async function createMember(suffix: string) {
  const reg = await request(app)
    .post('/api/v1/auth/register')
    .send({
      fullName: `Notif User ${suffix}`,
      email: `notif${suffix}@example.com`,
      mobile: `+9198769000${suffix.padStart(2, '0')}`,
      password: 'StrongPassword@2026',
      gender: 'FEMALE',
    });
  return {
    token: reg.body.data.accessToken as string,
    userId: reg.body.data.user.id as string,
  };
}

describe('Phase 11: Notifications, Email/SMS Retries & Secure File Management', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([
      User.syncIndexes(),
      Notification.syncIndexes(),
      NotificationPreference.syncIndexes(),
      MediaFile.syncIndexes(),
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

  it('creates deduplicated notifications, enforces ownership, read/unread state, and preferences', async () => {
    const userA = await createMember('01');
    const userB = await createMember('02');

    // Dispatch with dedupeKey twice -> second call deduplicated
    const first = await dispatchNotification({
      userId: userA.userId,
      type: 'MEMBERSHIP_ACTIVATED',
      category: 'MEMBERSHIP',
      title: 'Membership Activated',
      message: 'Your Premium plan is active.',
      dedupeKey: 'mem_act_001',
    });
    expect(first.deduplicated).toBe(false);

    const second = await dispatchNotification({
      userId: userA.userId,
      type: 'MEMBERSHIP_ACTIVATED',
      category: 'MEMBERSHIP',
      title: 'Membership Activated',
      message: 'Your Premium plan is active.',
      dedupeKey: 'mem_act_001',
    });
    expect(second.deduplicated).toBe(true);

    const listA = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(listA.status).toBe(200);
    expect(listA.body.data).toHaveLength(1);
    const notifId = listA.body.data[0].id as string;

    // Ownership check: User B cannot mark or delete User A's notification
    const idorRead = await request(app)
      .patch(`/api/v1/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(idorRead.status).toBe(404);

    // Mark read & unread count
    const markRead = await request(app)
      .patch(`/api/v1/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(markRead.status).toBe(200);

    const unreadRes = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(unreadRes.body.data.unreadCount).toBe(0);

    // Update preferences
    const prefRes = await request(app)
      .patch('/api/v1/notification-preferences')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ matchNotifications: false, marketingNotifications: false });
    expect(prefRes.status).toBe(200);
    expect(prefRes.body.data.matchNotifications).toBe(false);
    expect(prefRes.body.data.securityAlertsEnabled).toBe(true);
  });

  it('retries transient email/SMS provider failures and degrades gracefully without throwing', async () => {
    const emailSendMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('Timeout'))
      .mockResolvedValueOnce(undefined);

    const emailRes = await sendEmailWithRetry(
      'member@example.com',
      'WELCOME',
      { name: 'Ananya', body: 'Welcome to Tamil Matrimony' },
      { send: emailSendMock },
      3,
    );
    expect(emailRes.status).toBe('SENT');
    expect(emailRes.attempts).toBe(2);

    const alwaysFailSms = vi.fn().mockRejectedValue(new Error('SMS Gateway Down'));
    const smsRes = await sendSmsWithRetry(
      '+919876543210',
      'Your verification code is 123456',
      { send: alwaysFailSms },
      2,
    );
    expect(smsRes.status).toBe('FAILED');
    expect(smsRes.attempts).toBe(2);
  });

  it('validates file signatures, protects private documents, and prevents unauthorized deletion', async () => {
    const userA = await createMember('11');
    const userB = await createMember('12');

    // Spoofed signature rejected
    const spoof = await request(app)
      .post('/api/v1/uploads')
      .set('Authorization', `Bearer ${userA.token}`)
      .field('category', 'GALLERY_PHOTO')
      .attach('file', SPOOFED_BUFFER, { filename: 'spoof.png', contentType: 'image/png' });
    expect(spoof.status).toBe(400);

    // Valid private horoscope PDF upload
    const privUp = await request(app)
      .post('/api/v1/uploads')
      .set('Authorization', `Bearer ${userA.token}`)
      .field('category', 'HOROSCOPE_DOC')
      .attach('file', VALID_PDF_BUFFER, { filename: 'horo.pdf', contentType: 'application/pdf' });
    expect(privUp.status).toBe(201);
    expect(privUp.body.data.isPrivate).toBe(true);
    expect(privUp.body.data.url).toBeUndefined();
    const fileId = privUp.body.data.id as string;

    // User B cannot access User A's private document or delete it
    const idorAccess = await request(app)
      .get(`/api/v1/uploads/${fileId}/access`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(idorAccess.status).toBe(403);

    const idorDelete = await request(app)
      .delete(`/api/v1/uploads/${fileId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(idorDelete.status).toBe(403);

    // Owner gets signed URL and can delete
    const ownerAccess = await request(app)
      .get(`/api/v1/uploads/${fileId}/access`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(ownerAccess.status).toBe(200);
    expect(ownerAccess.body.data.accessUrl).toContain('signed');

    // Valid public gallery image
    const pubUp = await request(app)
      .post('/api/v1/uploads')
      .set('Authorization', `Bearer ${userA.token}`)
      .field('category', 'GALLERY_PHOTO')
      .attach('file', VALID_PNG_BUFFER, { filename: 'gal.png', contentType: 'image/png' });
    expect(pubUp.status).toBe(201);
    expect(pubUp.body.data.isPrivate).toBe(false);

    const ownDelete = await request(app)
      .delete(`/api/v1/uploads/${fileId}`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(ownDelete.status).toBe(200);
  });
});
