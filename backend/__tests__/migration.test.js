'use strict';

jest.mock('../config/firebaseAdmin', () => ({
  admin: { auth: () => ({ verifyIdToken: jest.fn() }) },
}));

const fs = require('fs');
const os = require('os');
const path = require('path');
const User = require('../models/User');
const { loadModels, transformDates, transformDocument, COLLECTION_ORDER } = require('../scripts/migrationUtils');
const { importCollection } = require('../scripts/mongoImport');
const {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} = require('../services/paymentVerification');
const crypto = require('crypto');
const Conversation = require('../models/Conversation');
const ContactRequest = require('../models/ContactRequest');
const { authorizeConversation } = require('../services/realtimeService');
const { isAuthorizedChatAttachment } = require('../utils/chatAttachment');

describe('Firestore migration utilities', () => {
  it('maps every known Firestore collection to a model using the same collection name', () => {
    const models = loadModels();
    const collectionOverrides = {
      favourites: 'shortlists',
      profilePrivate: 'profilePrivates',
    };
    for (const collection of COLLECTION_ORDER) {
      expect(models[collection].collection.name).toBe(collectionOverrides[collection] || collection);
    }
  });

  it('converts Firestore timestamp objects and nested ISO date fields', () => {
    const value = transformDates({
      createdAt: { _seconds: 1_800_000_000, _nanoseconds: 500_000_000 },
      nested: [{ readAt: '2026-01-02T03:04:05.000Z' }],
    });
    expect(value.createdAt).toEqual(new Date(1_800_000_000_500));
    expect(value.nested[0].readAt).toEqual(new Date('2026-01-02T03:04:05.000Z'));
  });

  it('preserves Firestore IDs and normalizes legacy captured payment fields', () => {
    const payment = transformDocument('payments', {
      _firestoreId: 'order-123',
      uid: 'member-123',
      purpose: 'REGISTRATION_FEE',
      status: 'CAPTURED',
      amountPaise: 10000,
    });
    expect(payment.legacyFirestoreId).toBe('order-123');
    expect(payment.razorpayOrderId).toBe('order-123');
    expect(payment.status).toBe('SUCCESS');
    expect(payment.purpose).toBe('MATRIMONY_PROFILE_REGISTRATION');
  });

  it('maps the profileInterests identity fields', () => {
    const interest = transformDocument('profileInterests', {
      _firestoreId: 'caller_target',
      uid: 'caller',
      targetUid: 'target',
    });
    expect(interest.id).toBe('caller_target');
    expect(interest.legacyFirestoreId).toBe('caller_target');
    expect(interest.targetUid).toBe('target');
  });
});

describe('chat attachment authorization', () => {
  const bucket = 'matrimony-project.firebasestorage.app';
  const conversationId = 'conversation-1';
  const uid = 'member-1';
  const attachmentPath = `chat-attachments/${conversationId}/${uid}/photo.png`;
  const attachmentUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(attachmentPath)}?alt=media&token=download-token`;

  it('accepts only a tokenized Firebase URL for the sender-owned conversation path', () => {
    expect(isAuthorizedChatAttachment({
      attachmentPath,
      attachmentUrl,
      conversationId,
      uid,
      bucket,
    })).toBe(true);

    expect(isAuthorizedChatAttachment({
      attachmentPath,
      attachmentUrl: 'https://example.test/photo.png',
      conversationId,
      uid,
      bucket,
    })).toBe(false);
    expect(isAuthorizedChatAttachment({
      attachmentPath,
      attachmentUrl,
      conversationId,
      uid: 'another-member',
      bucket,
    })).toBe(false);
  });
});

describe('Idempotent MongoDB import', () => {
  let exportDir;
  let records;
  let rawCollection;

  beforeEach(() => {
    exportDir = fs.mkdtempSync(path.join(os.tmpdir(), 'matrimony-migration-'));
    records = [];
    rawCollection = {
      createIndex: jest.fn().mockResolvedValue('legacyFirestoreId_1'),
      findOne: jest.fn(async filter => records.find(record =>
        Object.entries(filter).every(([field, value]) => record[field] === value)
      ) || null),
      insertOne: jest.fn(async document => {
        records.push({ ...document, _id: records.length + 1 });
        return { acknowledged: true };
      }),
    };
    fs.writeFileSync(path.join(exportDir, 'users.json'), JSON.stringify([{
      _firestoreId: 'firebase-uid-1',
      displayName: 'Tamil Member',
      role: 'BRIDE',
      email: 'member@example.test',
    }]));
  });

  describe('Razorpay signature validation', () => {
    const secret = 'test-secret';

    it('accepts a valid payment signature and rejects changed IDs', () => {
      const orderId = 'order_123';
      const paymentId = 'pay_456';
      const signature = crypto.createHmac('sha256', secret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');
      expect(verifyRazorpayPaymentSignature(orderId, paymentId, signature, secret)).toBe(true);
      expect(verifyRazorpayPaymentSignature(orderId, 'pay_other', signature, secret)).toBe(false);
      expect(verifyRazorpayPaymentSignature(orderId, paymentId, 'not-hex', secret)).toBe(false);
    });

    describe('Socket.IO conversation authorization', () => {
      afterEach(() => {
        jest.restoreAllMocks();
      });

      it('authorizes active participant conversations with an accepted request', async () => {
        jest.spyOn(Conversation, 'findOne').mockReturnValue({
          lean: jest.fn().mockResolvedValue({
            conversationId: 'conversation-1',
            participantUids: ['member-1', 'member-2'],
            contactRequestId: 'request-1',
            conversationStatus: 'ACTIVE',
          }),
        });
        const findRequest = jest.spyOn(ContactRequest, 'findOne');
        findRequest.mockReturnValue({
          lean: jest.fn().mockResolvedValue({ status: 'ACCEPTED' }),
        });
        await expect(authorizeConversation('member-1', 'conversation-1')).resolves.toMatchObject({
          conversationId: 'conversation-1',
        });
      });

      it('rejects conversations without an accepted contact request', async () => {
        jest.spyOn(Conversation, 'findOne').mockReturnValue({
          lean: jest.fn().mockResolvedValue({
            conversationId: 'conversation-1',
            participantUids: ['member-1', 'member-2'],
            contactRequestId: 'request-1',
            conversationStatus: 'ACTIVE',
          }),
        });
        jest.spyOn(ContactRequest, 'findOne').mockReturnValue({
          lean: jest.fn().mockResolvedValue(null),
        });
        await expect(authorizeConversation('member-1', 'conversation-1')).resolves.toBeNull();
      });
    });

    it('verifies a webhook against exact raw request bytes', () => {
      const raw = Buffer.from('{"event":"payment.captured"}');
      const signature = crypto.createHmac('sha256', secret).update(raw).digest('hex');
      expect(verifyRazorpayWebhookSignature(raw, signature, secret)).toBe(true);
      expect(verifyRazorpayWebhookSignature(Buffer.from('{"event":"payment.failed"}'), signature, secret)).toBe(false);
    });
  });

  afterEach(() => {
    fs.rmSync(exportDir, { recursive: true, force: true });
  });

  it('validates dry-runs without writing to MongoDB', async () => {
    const report = {};
    await importCollection({
      collection: 'users',
      Model: User,
      exportDir,
      dryRun: true,
      report,
      rawCollectionOverride: rawCollection,
    });
    expect(report.collections.users.status).toBe('ok');
    expect(rawCollection.insertOne).not.toHaveBeenCalled();
  });

  it('inserts once, then recognizes the same Firestore document on retry', async () => {
    const firstReport = {};
    await importCollection({
      collection: 'users',
      Model: User,
      exportDir,
      dryRun: false,
      report: firstReport,
      rawCollectionOverride: rawCollection,
    });
    const retryReport = {};
    await importCollection({
      collection: 'users',
      Model: User,
      exportDir,
      dryRun: false,
      report: retryReport,
      rawCollectionOverride: rawCollection,
    });
    expect(firstReport.collections.users.inserted).toBe(1);
    expect(retryReport.collections.users.alreadyImported).toBe(1);
    expect(rawCollection.insertOne).toHaveBeenCalledTimes(1);
    expect(records[0].legacyFirestoreId).toBe('firebase-uid-1');
  });
});
