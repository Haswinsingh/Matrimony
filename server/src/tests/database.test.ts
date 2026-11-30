import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase, getDatabaseStatus } from '../config/database';
import {
  AdminLog,
  HoroscopeDetails,
  PartnerPreferences,
  PrivateProfile,
  Profile,
  User,
  generateMatrimonyId,
} from '../models';
import { toPublicProfileDTO, toSafeUserDTO } from '../utils/dto';

let mongoServer: MongoMemoryServer;

describe('Phase 2: MongoDB Atlas Integration & Database Schemas', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await connectDatabase(uri);
    await Promise.all([
      User.syncIndexes(),
      Profile.syncIndexes(),
      PrivateProfile.syncIndexes(),
      PartnerPreferences.syncIndexes(),
      HoroscopeDetails.syncIndexes(),
      AdminLog.syncIndexes(),
    ]);
  }, 60000);

  afterEach(async () => {
    const collections = mongoose.connection.collections;
    await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('connects to MongoDB and reuses the pooled connection', async () => {
    expect(getDatabaseStatus()).toBe('connected');
    const secondConn = await connectDatabase(mongoServer.getUri());
    expect(secondConn.connection.readyState).toBe(1);
  });

  it('fails gracefully when MONGODB_URI is missing on a fresh disconnect', async () => {
    await disconnectDatabase();
    await expect(connectDatabase('')).rejects.toThrow(
      'MONGODB_URI environment variable is not configured',
    );
    await connectDatabase(mongoServer.getUri());
  });

  it('prevents duplicate email registrations', async () => {
    const id1 = await generateMatrimonyId(2026);
    const id2 = await generateMatrimonyId(2026);

    await User.create({
      matrimonyId: id1,
      email: 'karthik@example.com',
      mobile: '+919876543210',
      passwordHash: '$2b$12$hashedpasswordplaceholder',
      gender: 'MALE',
    });

    await expect(
      User.create({
        matrimonyId: id2,
        email: 'KARTHIK@example.com',
        mobile: '+919876543211',
        passwordHash: '$2b$12$hashedpasswordplaceholder',
        gender: 'MALE',
      }),
    ).rejects.toThrow(/duplicate key/i);
  });

  it('prevents duplicate mobile registrations', async () => {
    const id1 = await generateMatrimonyId(2026);
    const id2 = await generateMatrimonyId(2026);

    await User.create({
      matrimonyId: id1,
      email: 'user1@example.com',
      mobile: '+919876543210',
      passwordHash: '$2b$12$hashedpasswordplaceholder',
      gender: 'FEMALE',
    });

    await expect(
      User.create({
        matrimonyId: id2,
        email: 'user2@example.com',
        mobile: '+919876543210',
        passwordHash: '$2b$12$hashedpasswordplaceholder',
        gender: 'FEMALE',
      }),
    ).rejects.toThrow(/duplicate key/i);
  });

  it('generates unique Matrimony IDs atomically under concurrent registrations', async () => {
    const concurrentCount = 25;
    const ids = await Promise.all(
      Array.from({ length: concurrentCount }, () => generateMatrimonyId(2026)),
    );

    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(concurrentCount);
    for (const id of ids) {
      expect(id).toMatch(/^TM2026\d{5}$/);
    }
  });

  it('enforces schema validation across User, Profile, PartnerPreferences, and HoroscopeDetails', async () => {
    const id = await generateMatrimonyId(2026);

    await expect(
      User.create({
        matrimonyId: id,
        email: 'not-an-email',
        mobile: '123',
        passwordHash: 'hash',
        gender: 'MALE',
      }),
    ).rejects.toThrow();

    const user = await User.create({
      matrimonyId: id,
      email: 'valid@example.com',
      mobile: '+919876543212',
      passwordHash: '$2b$12$hashedvalue',
      gender: 'MALE',
    });

    await expect(
      Profile.create({
        userId: user._id,
        matrimonyId: id,
        gender: 'MALE',
        fullName: 'Arun Kumar',
        dateOfBirth: new Date('2015-01-01'),
        age: 11,
        heightCm: 175,
        maritalStatus: 'NEVER_MARRIED',
        religion: 'Hindu',
        caste: 'Mudaliar',
        motherTongue: 'Tamil',
        nativePlace: 'Madurai',
        nativeDistrict: 'Madurai',
        currentLocation: { city: 'Chennai', state: 'Tamil Nadu', country: 'India' },
        education: 'B.E.',
        occupation: 'Software Engineer',
      }),
    ).rejects.toThrow(/Minimum age is 18/);

    await expect(
      PartnerPreferences.create({
        userId: user._id,
        ageRange: { min: 30, max: 25 },
      }),
    ).rejects.toThrow(/Maximum preferred age/);

    await expect(
      HoroscopeDetails.create({
        userId: user._id,
        rasi: 'INVALID_RASI',
        nakshatra: 'ASHWINI',
        birthDate: new Date('1996-05-10'),
        birthTime: '08:30 AM',
        birthPlace: 'Madurai',
      }),
    ).rejects.toThrow();
  });

  it('separates private data from public Profile and strips sensitive fields in DTOs', async () => {
    const id = await generateMatrimonyId(2026);
    const user = await User.create({
      matrimonyId: id,
      email: 'priya@example.com',
      mobile: '+919876543299',
      passwordHash: '$2b$12$supersecrethash',
      refreshTokenHashes: ['hashed_refresh_token_1'],
      gender: 'FEMALE',
    });

    const profile = await Profile.create({
      userId: user._id,
      matrimonyId: id,
      gender: 'FEMALE',
      fullName: 'Priya Dharshini',
      dateOfBirth: new Date('1998-03-15'),
      age: 28,
      heightCm: 163,
      maritalStatus: 'NEVER_MARRIED',
      religion: 'Hindu',
      caste: 'Gounder',
      motherTongue: 'Tamil',
      nativePlace: 'Coimbatore',
      nativeDistrict: 'Coimbatore',
      currentLocation: { city: 'Bengaluru', state: 'Karnataka', country: 'India' },
      education: 'M.Tech',
      occupation: 'Product Manager',
      annualIncomeInr: 1800000,
      photos: [
        {
          url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
          publicId: 'profiles/secret_public_id',
          isPrimary: true,
          isApproved: true,
        },
      ],
    });

    await PrivateProfile.create({
      userId: user._id,
      primaryEmail: 'priya@example.com',
      primaryMobile: '+919876543299',
      residentialAddress: '12 Anna Nagar, Chennai',
      adminNotes: 'Internal verification note',
    });

    // Querying User without explicit +select must not return passwordHash or refreshTokenHashes
    const fetchedUser = await User.findById(user._id).lean();
    expect(fetchedUser).toBeTruthy();
    expect((fetchedUser as Record<string, unknown>).passwordHash).toBeUndefined();
    expect((fetchedUser as Record<string, unknown>).refreshTokenHashes).toBeUndefined();

    // SafeUserDTO must not expose email, mobile, or passwordHash
    const safeUser = toSafeUserDTO(user);
    expect((safeUser as unknown as Record<string, unknown>).passwordHash).toBeUndefined();
    expect((safeUser as unknown as Record<string, unknown>).email).toBeUndefined();
    expect((safeUser as unknown as Record<string, unknown>).mobile).toBeUndefined();

    // PublicProfileDTO must not expose private contact info or Cloudinary publicId
    const publicProfile = toPublicProfileDTO(profile);
    expect((publicProfile as unknown as Record<string, unknown>).primaryEmail).toBeUndefined();
    expect((publicProfile as unknown as Record<string, unknown>).primaryMobile).toBeUndefined();
    expect((publicProfile as unknown as Record<string, unknown>).residentialAddress).toBeUndefined();
    expect(publicProfile.photos[0]).toEqual({
      url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
      isPrimary: true,
    });
  });
});
