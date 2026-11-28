import { describe, expect, it } from 'vitest';
import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { BILLING_DEFAULTS, COLLECTIONS, FUNCTIONS_REGION } from '../config/constants';
import { assertMemberRole, requireAuth } from '../utils/errors';
import { parseOrThrow } from '../utils/validation';
import { getRuntimeSecret } from '../config/secrets';

describe('Stage 1 Cloud Functions Foundation', () => {
  it('defines canonical Firestore collections and billing defaults', () => {
    expect(COLLECTIONS.USERS).toBe('users');
    expect(COLLECTIONS.PROFILES).toBe('profiles');
    expect(COLLECTIONS.PROFILE_PRIVATE).toBe('profilePrivate');
    expect(COLLECTIONS.PAYMENTS).toBe('payments');
    expect(COLLECTIONS.ADMINS).toBe('admins');
    expect(COLLECTIONS.AUDIT_LOGS).toBe('auditLogs');
    expect(BILLING_DEFAULTS.REGISTRATION_FEE_INR).toBe(100);
    expect(BILLING_DEFAULTS.REGISTRATION_FEE_PAISE).toBe(10000);
    expect(BILLING_DEFAULTS.CURRENCY).toBe('INR');
    expect(FUNCTIONS_REGION).toBe('asia-south1');
  });

  it('rejects unauthenticated callable requests via requireAuth', () => {
    expect(() =>
      requireAuth({
        auth: undefined,
        data: {},
        rawRequest: {} as never,
        acceptsStreaming: false,
      })
    ).toThrowError(HttpsError);
  });

  it('prevents ADMIN self-assignment in assertMemberRole', () => {
    expect(() => assertMemberRole('BRIDE')).not.toThrow();
    expect(() => assertMemberRole('GROOM')).not.toThrow();
    expect(() => assertMemberRole('ADMIN')).toThrowError(HttpsError);
    expect(() => assertMemberRole('SUPER_ADMIN')).toThrowError(HttpsError);
  });

  it('maps Zod schema failures to invalid-argument HttpsError', () => {
    const schema = z.object({ age: z.number().min(18) });
    expect(parseOrThrow(schema, { age: 24 })).toEqual({ age: 24 });
    expect(() => parseOrThrow(schema, { age: 15 })).toThrowError(HttpsError);
  });

  it('throws clear error when required runtime secret is absent', () => {
    const mockSecret = {
      value: () => {
        throw new Error('Secret not mounted');
      },
    };
    delete process.env.TEST_MISSING_SECRET;
    expect(() => getRuntimeSecret(mockSecret, 'TEST_MISSING_SECRET')).toThrow(
      /Missing required runtime secret/
    );
  });
});
