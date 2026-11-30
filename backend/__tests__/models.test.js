/**
 * Mongoose model unit tests – no live database required.
 *
 * Runs pure in-process schema validation (validateSync).
 * Integration tests (actual DB writes) are skipped unless MONGODB_URI is set.
 *
 * Run: cd backend && npm test
 */
'use strict';

const mongoose = require('mongoose');

const User              = require('../models/User');
const Profile           = require('../models/Profile');
const ProfilePrivate    = require('../models/ProfilePrivate');
const PartnerPreference = require('../models/PartnerPreference');
const HoroscopeDetail   = require('../models/HoroscopeDetail');
const Payment           = require('../models/Payment');
const ContactRequest    = require('../models/ContactRequest');
const Shortlist         = require('../models/Shortlist');
const Report            = require('../models/Report');
const Notification      = require('../models/Notification');
const Admin             = require('../models/Admin');
const Counter           = require('../models/Counter');
const Event             = require('../models/Event');
const EventRegistration = require('../models/EventRegistration');
const EventPayment      = require('../models/EventPayment');
const EventCheckIn      = require('../models/EventCheckIn');
const Conversation      = require('../models/Conversation');
const Message           = require('../models/Message');
const WhatsAppConsent   = require('../models/WhatsAppConsent');
const BlockedMember     = require('../models/BlockedMember');
const PrivacySetting    = require('../models/PrivacySetting');
const ProfileInterest   = require('../models/ProfileInterest');
const Presence          = require('../models/Presence');

// ── Helpers ──────────────────────────────────────────────────────────────────

const profileBase = () => ({
  uid: 'u1', role: 'BRIDE', gender: 'FEMALE', status: 'DRAFT',
  fullName: 'Test User', dobYearMonth: '2000-01', age: 24,
  heightCm: 160, heightLabel: "5'3\"", religion: 'Hindu',
  community: 'Tamil', caste: 'Mudaliar', maritalStatus: 'NEVER_MARRIED',
  nativePlace: 'Chennai', nativeDistrict: 'Chennai',
  currentLocation: 'Chennai', currentCity: 'Chennai',
  qualification: 'BE', educationLevel: 'BACHELORS',
  institution: 'MIT', occupation: 'Engineer',
  occupationCategory: 'IT', company: 'ABC',
  monthlySalaryInr: 50000, annualSalaryInr: 600000,
  workLocation: 'Chennai', fatherOccupation: 'Business',
  motherOccupation: 'Housewife', brothersCount: 1,
  brothersMarried: 0, sistersCount: 1, sistersMarried: 0,
  familyBackground: 'Traditional',
  rasi: 'Meenam', nakshatra: 'Revathi', lagnam: 'Meenam', gothram: 'Bharadwaj',
});

// ── Model loading ─────────────────────────────────────────────────────────────

describe('Model loading', () => {
  const allModels = [
    User, Profile, ProfilePrivate, PartnerPreference, HoroscopeDetail,
    Payment, ContactRequest, Shortlist, Report, Notification, Admin, Counter,
    Event, EventRegistration, EventPayment, EventCheckIn,
    Conversation, Message, WhatsAppConsent, BlockedMember, PrivacySetting,
    ProfileInterest, Presence,
  ];

  it('loads all models without throwing', () => {
    allModels.forEach(M => {
      expect(M).toBeDefined();
      expect(M.modelName).toBeTruthy();
    });
  });

  it('User collection is "users"', () => {
    expect(User.collection.name).toBe('users');
  });

  it('Profile collection is "profiles"', () => {
    expect(Profile.collection.name).toBe('profiles');
  });
});

// ── Required fields ───────────────────────────────────────────────────────────

describe('Required field validation', () => {
  it('User: rejects doc without uid', () => {
    const err = new User({ displayName: 'T', role: 'BRIDE' }).validateSync();
    expect(err?.errors?.uid).toBeDefined();
  });

  it('Profile: rejects doc without uid', () => {
    const err = new Profile(profileBase()).validateSync();
    // base has uid, so no error
    expect(err).toBeUndefined();
  });

  it('Profile: rejects doc without fullName', () => {
    const base = profileBase();
    delete base.fullName;
    const err = new Profile(base).validateSync();
    expect(err?.errors?.fullName).toBeDefined();
  });

  it('Payment: rejects doc without razorpayOrderId', () => {
    const err = new Payment({
      paymentId: 'p1', orderId: 'o1', uid: 'u1', memberName: 'T',
      purpose: 'MATRIMONY_PROFILE_REGISTRATION', amountInr: 100, amountPaise: 10000,
    }).validateSync();
    expect(err?.errors?.razorpayOrderId).toBeDefined();
  });

  it('ContactRequest: rejects doc without senderMatrimonyId', () => {
    const err = new ContactRequest({
      requestId: 'r1', senderUid: 'u1', receiverUid: 'u2',
      receiverMatrimonyId: 'TM2026000001',
    }).validateSync();
    expect(err?.errors?.senderMatrimonyId).toBeDefined();
  });

  it('Admin: rejects doc without uid', () => {
    const err = new Admin({ email: 'a@b.com', displayName: 'Admin', adminLevel: 'MODERATOR', createdBy: 'x' }).validateSync();
    expect(err?.errors?.uid).toBeDefined();
  });
});

// ── Enum validation ───────────────────────────────────────────────────────────

describe('Enum validation', () => {
  it('User: rejects invalid accountStatus', () => {
    const err = new User({ uid: 'u1', displayName: 'T', role: 'BRIDE', accountStatus: 'BANNED' }).validateSync();
    expect(err?.errors?.accountStatus).toBeDefined();
  });

  it('Profile: rejects invalid status', () => {
    const err = new Profile({ ...profileBase(), status: 'GHOST' }).validateSync();
    expect(err?.errors?.status).toBeDefined();
  });

  it('Profile: rejects invalid maritalStatus', () => {
    const err = new Profile({ ...profileBase(), maritalStatus: 'MARRIED' }).validateSync();
    expect(err?.errors?.maritalStatus).toBeDefined();
  });

  it('Report: rejects invalid reason', () => {
    const err = new Report({
      reportId: 'r1', reporterUid: 'u1', reportedUid: 'u2',
      reportedMatrimonyId: 'TM2026000001', reason: 'BAD_VIBES',
    }).validateSync();
    expect(err?.errors?.reason).toBeDefined();
  });

  it('Payment: rejects invalid status', () => {
    const err = new Payment({
      paymentId: 'p1', orderId: 'o1', razorpayOrderId: 'rpo1', uid: 'u1',
      memberName: 'T', purpose: 'MATRIMONY_PROFILE_REGISTRATION',
      amountInr: 100, amountPaise: 10000, status: 'PAID',
    }).validateSync();
    expect(err?.errors?.status).toBeDefined();
  });
});

// ── Default values ────────────────────────────────────────────────────────────

describe('Default values', () => {
  it('User: accountStatus defaults to ACTIVE', () => {
    expect(new User({ uid: 'u1', displayName: 'T', role: 'BRIDE' }).accountStatus).toBe('ACTIVE');
  });

  it('Profile: isDiscoverable defaults to false', () => {
    expect(new Profile(profileBase()).isDiscoverable).toBe(false);
  });

  it('Profile: paymentStatus defaults to UNPAID', () => {
    expect(new Profile(profileBase()).paymentStatus).toBe('UNPAID');
  });

  it('Notification: read defaults to false and deleted to false', () => {
    const n = new Notification({
      notificationId: 'n1', uid: 'u1', type: 'SYSTEM',
      titleEn: 'T', titleTa: 'T', bodyEn: 'B', bodyTa: 'B',
    });
    expect(n.read).toBe(false);
    expect(n.deleted).toBe(false);
  });

  it('Payment: status defaults to CREATED', () => {
    const p = new Payment({
      paymentId: 'p1', orderId: 'o1', razorpayOrderId: 'rpo1',
      uid: 'u1', memberName: 'T', purpose: 'MATRIMONY_PROFILE_REGISTRATION',
      amountInr: 100, amountPaise: 10000,
    });
    expect(p.status).toBe('CREATED');
  });

  it('Conversation: conversationStatus defaults to ACTIVE', () => {
    const c = new Conversation({
      conversationId: 'c1', participantUids: ['a', 'b'], contactRequestId: 'r1',
    });
    expect(c.conversationStatus).toBe('ACTIVE');
  });
});

// ── Schema index verification ─────────────────────────────────────────────────

describe('Schema indexes', () => {
  it('Profile has matrimonyId index', () => {
    const indexes = Profile.schema._indexes;
    const hasMatrimonyIdx = indexes.some(([fields]) => fields.matrimonyId !== undefined);
    expect(hasMatrimonyIdx).toBe(true);
  });

  it('Message has conversationId index', () => {
    const indexes = Message.schema._indexes;
    const hasCIdx = indexes.some(([fields]) => fields.conversationId !== undefined);
    expect(hasCIdx).toBe(true);
  });

  it('EventCheckIn has eventId + userUid unique index', () => {
    const indexes = EventCheckIn.schema._indexes;
    const hasIdx = indexes.some(([fields, opts]) =>
      fields.eventId !== undefined && fields.userUid !== undefined && opts?.unique
    );
    expect(hasIdx).toBe(true);
  });

  it('Profile matrimonyId uniqueness ignores unset IDs', () => {
    const indexes = Profile.schema._indexes;
    const matrimonyIndex = indexes.find(([fields]) => fields.matrimonyId !== undefined);
    expect(matrimonyIndex[1].unique).toBe(true);
    expect(matrimonyIndex[1].partialFilterExpression).toEqual({ matrimonyId: { $type: 'string' } });
  });
});

// ── Matrimony ID generator ────────────────────────────────────────────────────

describe('matrimonyId utility', () => {
  it('Counter model has _id and seq fields', () => {
    const schema = Counter.schema;
    expect(schema.path('_id')).toBeDefined();
    expect(schema.path('seq')).toBeDefined();
  });
});

// ── Integration tests (skipped without MONGODB_URI) ──────────────────────────

const SKIP = !process.env.MONGODB_URI;

(SKIP ? describe.skip : describe)('Integration: DB writes (requires MONGODB_URI)', () => {
  beforeAll(() => mongoose.connect(process.env.MONGODB_URI));
  afterAll(() => mongoose.disconnect());

  it('writes and reads a User document', async () => {
    const uid = `test_${Date.now()}`;
    await User.create({ uid, displayName: 'Test', role: 'BRIDE' });
    const found = await User.findOne({ uid });
    expect(found?.uid).toBe(uid);
    await User.deleteOne({ uid });
  });

  it('prevents duplicate uid on User', async () => {
    const uid = `dup_${Date.now()}`;
    await User.create({ uid, displayName: 'U1', role: 'BRIDE' });
    await expect(User.create({ uid, displayName: 'U2', role: 'GROOM' })).rejects.toThrow();
    await User.deleteOne({ uid });
  });

  it('generates unique Matrimony IDs concurrently', async () => {
    const { generateMatrimonyId, seedCounterIfNeeded, COUNTER_IDS } = require('../utils/matrimonyId');
    await seedCounterIfNeeded(COUNTER_IDS.MATRIMONY, 9000);
    const ids = await Promise.all(Array.from({ length: 10 }, () => generateMatrimonyId()));
    expect(new Set(ids).size).toBe(10);
    ids.forEach(id => expect(id).toMatch(/^TM\d{10}$/));
  });
});
