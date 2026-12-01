import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { PrivateProfile, User, generateMatrimonyId } from '../models';
import { SafeUserDTO, toSafeUserDTO } from '../utils/dto';
import { createAndSendOtp, verifyOtpCode } from './otp.service';
import {
  generateOpaqueToken,
  hashToken,
  parseDurationMs,
  signAccessToken,
} from './token.service';

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 10 : 12;
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const ACCOUNT_LOCK_MS = 15 * 60 * 1000;
// Precomputed dummy hash for constant-time comparison when user is not found
const DUMMY_PASSWORD_HASH = '$2a$10$CwTycUXWue0Thq9StjUM0uJ8z3o3R7k5X7f5X7f5X7f5X7f5X7f5X';

export interface AuthSessionResult {
  user: SafeUserDTO;
  accessToken: string;
  refreshToken: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function createRefreshRecord(familyId?: string) {
  const rawToken = generateOpaqueToken(48);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + parseDurationMs(env.JWT_REFRESH_EXPIRES_IN));
  return {
    rawToken,
    record: {
      tokenHash,
      familyId: familyId ?? generateOpaqueToken(16),
      expiresAt,
      createdAt: new Date(),
    },
  };
}

export async function registerUser(input: {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  gender: 'MALE' | 'FEMALE';
}): Promise<AuthSessionResult> {
  const existing = await User.findOne({
    $or: [{ email: input.email.toLowerCase() }, { mobile: input.mobile }],
  }).lean();

  if (existing) {
    throw new AppError('An account with this email or mobile number already exists', 409);
  }

  const matrimonyId = await generateMatrimonyId();
  const passwordHash = await hashPassword(input.password);
  const { rawToken, record } = createRefreshRecord();

  // Role is assigned exclusively on the backend — never from request input
  const user = await User.create({
    matrimonyId,
    fullName: input.fullName,
    email: input.email.toLowerCase(),
    mobile: input.mobile,
    passwordHash,
    role: 'USER',
    gender: input.gender,
    refreshTokens: [record],
  });

  await PrivateProfile.create({
    userId: user._id,
    primaryEmail: user.email,
    primaryMobile: user.mobile,
  });

  // Dispatch initial email and mobile verification OTPs
  await createAndSendOtp(user._id as Types.ObjectId, 'EMAIL_VERIFY', 'EMAIL', user.email);
  await createAndSendOtp(user._id as Types.ObjectId, 'MOBILE_VERIFY', 'MOBILE', user.mobile);

  const accessToken = signAccessToken({
    sub: String(user._id),
    role: user.role,
    matrimonyId: user.matrimonyId,
    gender: user.gender,
  });

  return {
    user: toSafeUserDTO(user),
    accessToken,
    refreshToken: rawToken,
  };
}

export async function loginUser(input: {
  identifier: string;
  password: string;
  portalGender?: 'MALE' | 'FEMALE';
}): Promise<AuthSessionResult> {
  const normalized = input.identifier.trim();
  const query = normalized.includes('@')
    ? { email: normalized.toLowerCase() }
    : { mobile: normalized };

  const user = await User.findOne({ ...query, isDeleted: false }).select(
    '+passwordHash +failedLoginAttempts +lockUntil +refreshTokens',
  );

  if (!user) {
    // Constant-time mitigation against timing-based account enumeration
    await verifyPassword(input.password, DUMMY_PASSWORD_HASH);
    throw new AppError('Invalid credentials', 401);
  }

  if (user.isSuspended || !user.isActive) {
    throw new AppError('Invalid credentials', 401);
  }

  if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
    throw new AppError(
      'Account temporarily locked due to multiple failed login attempts. Please try again later.',
      423,
    );
  }

  const isPasswordValid = await verifyPassword(input.password, user.passwordHash);
  if (!isPasswordValid) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
      user.lockUntil = new Date(Date.now() + ACCOUNT_LOCK_MS);
    }
    await user.save();
    throw new AppError('Invalid credentials', 401);
  }

  // Enforce portal-specific gender validation strictly from the DB user record
  // Checked only after password verification to prevent unauthenticated gender enumeration
  if (input.portalGender && user.gender !== input.portalGender) {
    const mismatchMsg =
      user.gender === 'MALE'
        ? 'This account is registered as a Groom (Male) member. Please sign in through the Male Login portal.'
        : 'This account is registered as a Bride (Female) member. Please sign in through the Female Login portal.';
    throw new AppError(mismatchMsg, 403);
  }

  // Reset failed attempts & issue new refresh token family
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;

  const { rawToken, record } = createRefreshRecord();
  const activeTokens = (user.refreshTokens ?? []).filter(
    (t) => !t.revokedAt && t.expiresAt.getTime() > Date.now(),
  );
  user.refreshTokens = [...activeTokens.slice(-9), record];
  await user.save();

  const accessToken = signAccessToken({
    sub: String(user._id),
    role: user.role,
    matrimonyId: user.matrimonyId,
    gender: user.gender,
  });

  return {
    user: toSafeUserDTO(user),
    accessToken,
    refreshToken: rawToken,
  };
}

export async function refreshUserSession(rawRefreshToken: string): Promise<AuthSessionResult> {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token is missing', 401);
  }

  const tokenHash = hashToken(rawRefreshToken);
  const now = new Date();

  // First, attempt an atomic conditional claim: revoke the presented token only if still active & unexpired.
  // MongoDB's single-document atomicity guarantees only one concurrent request can match and rotate it.
  const claimedUser = await User.findOneAndUpdate(
    {
      isDeleted: false,
      isSuspended: false,
      isActive: true,
      refreshTokens: {
        $elemMatch: {
          tokenHash,
          revokedAt: { $exists: false },
          expiresAt: { $gt: now },
        },
      },
    },
    {
      $set: { 'refreshTokens.$[matched].revokedAt': now },
    },
    {
      new: false,
      arrayFilters: [
        {
          'matched.tokenHash': tokenHash,
          'matched.revokedAt': { $exists: false },
        },
      ],
      select: '+refreshTokens +passwordChangedAt',
    },
  );

  if (claimedUser) {
    const claimedToken = claimedUser.refreshTokens.find((t) => t.tokenHash === tokenHash);
    if (!claimedToken) {
      throw new AppError('Invalid refresh session', 401);
    }

    // Preserve the token family so reuse detection across rotated tokens continues to work.
    const { rawToken, record } = createRefreshRecord(claimedToken.familyId);
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: claimedUser._id,
        isDeleted: false,
        isSuspended: false,
        isActive: true,
        ...(claimedUser.passwordChangedAt
          ? { passwordChangedAt: claimedUser.passwordChangedAt }
          : { passwordChangedAt: { $exists: false } }),
      },
      {
        $push: { refreshTokens: record },
      },
      {
        new: true,
      },
    );

    if (!updatedUser) {
      throw new AppError('Invalid refresh session', 401);
    }

    const accessToken = signAccessToken({
      sub: String(updatedUser._id),
      role: updatedUser.role,
      matrimonyId: updatedUser.matrimonyId,
      gender: updatedUser.gender,
    });
    return {
      user: toSafeUserDTO(updatedUser),
      accessToken,
      refreshToken: rawToken,
    };
  }

  // Rotation failed – determine why.
  // Fetch the token document (if it exists) to differentiate invalid, expired, or reused.
  const userWithToken = await User.findOne({
    isDeleted: false,
    'refreshTokens.tokenHash': tokenHash,
  }).select('+refreshTokens');

  if (!userWithToken || userWithToken.isSuspended || !userWithToken.isActive) {
    throw new AppError('Invalid refresh session', 401);
  }

  const matched = userWithToken.refreshTokens.find((t) => t.tokenHash === tokenHash);
  if (!matched) {
    throw new AppError('Invalid refresh session', 401);
  }

  // Token exists but is either revoked or expired.
  if (matched.revokedAt) {
    // Refresh token reuse detected – revoke entire family.
    const compromisedFamily = matched.familyId;
    await User.updateOne(
      { _id: userWithToken._id },
      {
        $set: {
          'refreshTokens.$[elem].revokedAt': now,
        },
      },
      {
        arrayFilters: [{ 'elem.familyId': compromisedFamily, 'elem.revokedAt': { $exists: false } }],
      },
    );
    throw new AppError('Refresh token reuse detected. Session family revoked.', 401);
  }

  if (matched.expiresAt.getTime() < now.getTime()) {
    // Expired token – mark as revoked for audit.
    await User.updateOne(
      { _id: userWithToken._id, 'refreshTokens.tokenHash': tokenHash },
      { $set: { 'refreshTokens.$.revokedAt': now } },
    );
    throw new AppError('Refresh session expired', 401);
  }

  // Fallback – should not happen but guard.
  throw new AppError('Invalid refresh session', 401);
}

export async function logoutSession(rawRefreshToken?: string): Promise<void> {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await User.updateOne(
    { 'refreshTokens.tokenHash': tokenHash },
    { $set: { 'refreshTokens.$.revokedAt': new Date() } },
  );
}

export async function logoutAllSessions(userId: string): Promise<void> {
  const user = await User.findById(userId).select('+refreshTokens');
  if (!user) return;
  const now = new Date();
  user.refreshTokens = user.refreshTokens.map((t) =>
    t.revokedAt ? t : { ...t, revokedAt: now },
  );
  await user.save();
}

export async function verifyUserEmailOtp(userId: string, otp: string): Promise<SafeUserDTO> {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  await verifyOtpCode(user._id as Types.ObjectId, 'EMAIL_VERIFY', otp);
  user.isEmailVerified = true;
  await user.save();
  return toSafeUserDTO(user);
}

export async function verifyUserMobileOtp(userId: string, otp: string): Promise<SafeUserDTO> {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  await verifyOtpCode(user._id as Types.ObjectId, 'MOBILE_VERIFY', otp);
  user.isMobileVerified = true;
  await user.save();
  return toSafeUserDTO(user);
}

export async function resendVerificationOtp(
  userId: string,
  purpose: 'EMAIL_VERIFY' | 'MOBILE_VERIFY',
): Promise<void> {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  if (purpose === 'EMAIL_VERIFY') {
    await createAndSendOtp(user._id as Types.ObjectId, 'EMAIL_VERIFY', 'EMAIL', user.email);
  } else {
    await createAndSendOtp(user._id as Types.ObjectId, 'MOBILE_VERIFY', 'MOBILE', user.mobile);
  }
}


export async function requestPasswordReset(
  identifier: string,
  channel: 'EMAIL' | 'MOBILE',
): Promise<void> {
  const normalized = identifier.trim();
  const query = normalized.includes('@')
    ? { email: normalized.toLowerCase() }
    : { mobile: normalized };

  const user = await User.findOne({ ...query, isDeleted: false });
  if (!user) {
    // Do not reveal whether the account exists
    return;
  }

  const target = channel === 'EMAIL' ? user.email : user.mobile;
  await createAndSendOtp(user._id as Types.ObjectId, 'PASSWORD_RESET', channel, target);
}

export async function resetPasswordWithOtp(input: {
  identifier: string;
  otp: string;
  newPassword: string;
}): Promise<void> {
  const normalized = input.identifier.trim();
  const query = normalized.includes('@')
    ? { email: normalized.toLowerCase() }
    : { mobile: normalized };

  const user = await User.findOne({ ...query, isDeleted: false }).select('+refreshTokens');
  if (!user) {
    throw new AppError('Invalid or expired OTP', 400);
  }

  await verifyOtpCode(user._id as Types.ObjectId, 'PASSWORD_RESET', input.otp);

  user.passwordHash = await hashPassword(input.newPassword);
  user.passwordChangedAt = new Date();
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  // Revoke all active sessions after password reset
  const now = new Date();
  user.refreshTokens = (user.refreshTokens ?? []).map((t) =>
    t.revokedAt ? t : { ...t, revokedAt: now },
  );
  await user.save();
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = await User.findById(userId).select('+passwordHash +refreshTokens');
  if (!user) throw new AppError('User not found', 404);

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError('Current password is incorrect', 401);
  }

  user.passwordHash = await hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  const now = new Date();
  user.refreshTokens = (user.refreshTokens ?? []).map((t) =>
    t.revokedAt ? t : { ...t, revokedAt: now },
  );
  await user.save();
}
