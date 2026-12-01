import { Types } from 'mongoose';
import { AppError } from '../middleware/errorHandler';
import {
  AdminLog,
  Block,
  HoroscopeDetails,
  IProfile,
  Interest,
  Notification,
  PartnerPreferences,
  Profile,
  Shortlist,
  User,
} from '../models';
import { toPublicProfileDTO } from '../utils/dto';
import { getRecommendedMatches } from './search.service';
import { calculateAgeFromDob, getRegistrationStatus } from './registration.service';

export interface MyProfileDTO {
  matrimonyId: string;
  fullName: string;
  gender: 'MALE' | 'FEMALE';
  dateOfBirth?: string;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  physicalStatus?: string;
  maritalStatus?: string;
  religion?: string;
  caste?: string;
  subCaste?: string;
  motherTongue: string;
  nativePlace?: string;
  nativeDistrict?: string;
  currentLocation: {
    city?: string;
    district?: string;
    state?: string;
    country: string;
  };
  educationLevel?: string;
  education?: string;
  college?: string;
  occupation?: string;
  company?: string;
  annualIncomeInr: number;
  workLocation?: string;
  familyDetails: IProfile['familyDetails'];
  aboutMe?: string;
  photos: Array<{ url: string; publicId: string; isPrimary: boolean; isApproved: boolean }>;
  privacySettings: IProfile['privacySettings'];
  approvalStatus: string;
  isVerified: boolean;
  membershipTier: string;
  profileCompletion: number;
  registrationCompleted: boolean;
  updatedAt: string;
}

export interface UserSettingsDTO {
  matrimonyId: string;
  isEmailVerified: boolean;
  isMobileVerified: boolean;
  activeSessionCount: number;
  deactivationRequested: boolean;
  deactivationRequestedAt?: string;
  privacySettings: {
    showPhotosToAll: boolean;
    showHoroscopeToAll: boolean;
    profileVisibility: 'PUBLIC' | 'MEMBERS_ONLY' | 'HIDDEN';
    contactVisibility: 'MUTUAL_ACCEPT_ONLY' | 'HIDDEN';
    discoverableInSearch: boolean;
  };
}

async function ensureProfile(userId: string): Promise<IProfile> {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  let profile = await Profile.findOne({ userId: user._id, isDeleted: false });
  if (!profile) {
    profile = await Profile.create({
      userId: user._id,
      matrimonyId: user.matrimonyId,
      gender: user.gender,
      fullName: user.fullName,
      motherTongue: 'Tamil',
      currentLocation: { country: 'India' },
    });
  }
  return profile;
}

function toMyProfileDTO(profile: IProfile, registrationCompleted: boolean): MyProfileDTO {
  return {
    matrimonyId: profile.matrimonyId,
    fullName: profile.fullName,
    gender: profile.gender,
    dateOfBirth: profile.dateOfBirth?.toISOString().slice(0, 10),
    age: profile.age,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    physicalStatus: profile.physicalStatus,
    maritalStatus: profile.maritalStatus,
    religion: profile.religion,
    caste: profile.caste,
    subCaste: profile.subCaste,
    motherTongue: profile.motherTongue,
    nativePlace: profile.nativePlace,
    nativeDistrict: profile.nativeDistrict,
    currentLocation: profile.currentLocation,
    educationLevel: profile.educationLevel,
    education: profile.education,
    college: profile.college,
    occupation: profile.occupation,
    company: profile.company,
    annualIncomeInr: profile.annualIncomeInr,
    workLocation: profile.workLocation,
    familyDetails: profile.familyDetails,
    aboutMe: profile.aboutMe,
    photos: profile.photos.map((p) => ({
      url: p.url,
      publicId: p.publicId,
      isPrimary: p.isPrimary,
      isApproved: p.isApproved,
    })),
    privacySettings: profile.privacySettings,
    approvalStatus: profile.approvalStatus,
    isVerified: profile.isVerified,
    membershipTier: profile.membershipTier,
    profileCompletion: profile.profileCompletion,
    registrationCompleted,
    updatedAt: profile.updatedAt.toISOString(),
  };
}

export async function getMyProfile(userId: string): Promise<MyProfileDTO> {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);
  await ensureProfile(userId);
  const status = await getRegistrationStatus(userId);
  const refreshed = await ensureProfile(userId);
  refreshed.profileCompletion = status.profileCompletion;
  await refreshed.save();
  return toMyProfileDTO(refreshed, user.registrationCompleted);
}

export async function updateMyProfile(
  userId: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  input: Record<string, any>,
): Promise<MyProfileDTO> {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);
  const profile = await ensureProfile(userId);

  // Explicit allowlist of editable fields (prevents mass assignment of role/approvalStatus/membershipTier)
  if (input.fullName !== undefined) {
    profile.fullName = input.fullName;
    user.fullName = input.fullName;
    await user.save();
  }
  if (input.dateOfBirth !== undefined) {
    const dob = new Date(input.dateOfBirth);
    const age = calculateAgeFromDob(dob);
    if (age < 18 || age > 90) {
      throw new AppError('Member age must be between 18 and 90 years', 400);
    }
    profile.dateOfBirth = dob;
    profile.age = age;
  }
  if (input.heightCm !== undefined) profile.heightCm = input.heightCm;
  if (input.weightKg !== undefined) profile.weightKg = input.weightKg;
  if (input.physicalStatus !== undefined) profile.physicalStatus = input.physicalStatus;
  if (input.maritalStatus !== undefined) profile.maritalStatus = input.maritalStatus;
  if (input.religion !== undefined) profile.religion = input.religion;
  if (input.caste !== undefined) profile.caste = input.caste;
  if (input.subCaste !== undefined) profile.subCaste = input.subCaste;
  if (input.motherTongue !== undefined) profile.motherTongue = input.motherTongue;
  if (input.nativePlace !== undefined) profile.nativePlace = input.nativePlace;
  if (input.nativeDistrict !== undefined) profile.nativeDistrict = input.nativeDistrict;
  if (input.currentLocation !== undefined) {
    profile.currentLocation = {
      country: input.currentLocation.country ?? profile.currentLocation.country ?? 'India',
      state: input.currentLocation.state ?? profile.currentLocation.state,
      district: input.currentLocation.district ?? profile.currentLocation.district,
      city: input.currentLocation.city ?? profile.currentLocation.city,
    };
  }
  if (input.educationLevel !== undefined) profile.educationLevel = input.educationLevel;
  if (input.education !== undefined) profile.education = input.education;
  if (input.college !== undefined) profile.college = input.college;
  if (input.occupation !== undefined) profile.occupation = input.occupation;
  if (input.company !== undefined) profile.company = input.company;
  if (input.annualIncomeInr !== undefined) profile.annualIncomeInr = input.annualIncomeInr;
  if (input.workLocation !== undefined) profile.workLocation = input.workLocation;
  if (input.familyDetails !== undefined) {
    profile.familyDetails = {
      ...profile.familyDetails,
      ...input.familyDetails,
    };
  }
  if (input.aboutMe !== undefined) profile.aboutMe = input.aboutMe;

  await profile.save();
  return getMyProfile(userId);
}

export async function getMyPreferences(userId: string) {
  let prefs = await PartnerPreferences.findOne({ userId });
  if (!prefs) {
    prefs = await PartnerPreferences.create({ userId: new Types.ObjectId(userId) });
  }
  return {
    ageRange: prefs.ageRange,
    heightRangeCm: prefs.heightRangeCm,
    maritalStatuses: prefs.maritalStatuses,
    religions: prefs.religions,
    castes: prefs.castes,
    motherTongues: prefs.motherTongues,
    educations: prefs.educations,
    occupations: prefs.occupations,
    minAnnualIncomeInr: prefs.minAnnualIncomeInr,
    locations: prefs.locations,
    doshamPreference: prefs.doshamPreference,
  };
}

export async function updateMyPreferences(
  userId: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  input: Record<string, any>,
) {
  let prefs = await PartnerPreferences.findOne({ userId });
  if (!prefs) {
    prefs = new PartnerPreferences({ userId: new Types.ObjectId(userId) });
  }
  prefs.ageRange = input.ageRange;
  prefs.heightRangeCm = input.heightRangeCm;
  prefs.maritalStatuses = input.maritalStatuses;
  prefs.religions = input.religions;
  prefs.castes = input.castes;
  prefs.motherTongues = input.motherTongues;
  prefs.educations = input.educations;
  prefs.occupations = input.occupations;
  prefs.minAnnualIncomeInr = input.minAnnualIncomeInr;
  prefs.locations = input.locations;
  prefs.doshamPreference = input.doshamPreference;
  await prefs.save();

  return getMyPreferences(userId);
}

export async function getMyHoroscope(userId: string) {
  const horoscope = await HoroscopeDetails.findOne({ userId });
  if (!horoscope) return null;
  return {
    rasi: horoscope.rasi,
    nakshatra: horoscope.nakshatra,
    lagnam: horoscope.lagnam,
    dosham: horoscope.dosham,
    birthDate: horoscope.birthDate.toISOString().slice(0, 10),
    birthTime: horoscope.birthTime,
    birthPlace: horoscope.birthPlace,
    planetaryPositions: horoscope.planetaryPositions ?? [],
    horoscopeDocumentUrl: horoscope.horoscopeDocumentUrl,
    isPublic: horoscope.isPublic,
  };
}

export async function updateMyHoroscope(
  userId: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  input: Record<string, any>,
) {
  let horoscope = await HoroscopeDetails.findOne({ userId });
  if (!horoscope) {
    horoscope = new HoroscopeDetails({ userId: new Types.ObjectId(userId) });
  }
  horoscope.rasi = input.rasi;
  horoscope.nakshatra = input.nakshatra;
  horoscope.lagnam = input.lagnam;
  horoscope.dosham = input.dosham ?? 'NONE';
  horoscope.birthDate = new Date(input.birthDate);
  horoscope.birthTime = input.birthTime;
  horoscope.birthPlace = input.birthPlace;
  if (input.planetaryPositions !== undefined) {
    horoscope.planetaryPositions = input.planetaryPositions;
  }
  if (input.isPublic !== undefined) horoscope.isPublic = input.isPublic;
  await horoscope.save();

  return getMyHoroscope(userId);
}

export async function getUserSettings(userId: string): Promise<UserSettingsDTO> {
  const user = await User.findById(userId).select('+refreshTokens');
  if (!user) throw new AppError('User not found', 404);
  const profile = await ensureProfile(userId);

  const activeSessionCount = (user.refreshTokens ?? []).filter(
    (t) => !t.revokedAt && t.expiresAt.getTime() > Date.now(),
  ).length;

  return {
    matrimonyId: user.matrimonyId,
    isEmailVerified: user.isEmailVerified,
    isMobileVerified: user.isMobileVerified,
    activeSessionCount,
    deactivationRequested: Boolean(user.deactivationRequestedAt),
    deactivationRequestedAt: user.deactivationRequestedAt?.toISOString(),
    privacySettings: {
      showPhotosToAll: profile.privacySettings?.showPhotosToAll ?? true,
      showHoroscopeToAll: profile.privacySettings?.showHoroscopeToAll ?? false,
      profileVisibility: profile.privacySettings?.profileVisibility ?? 'MEMBERS_ONLY',
      contactVisibility: profile.privacySettings?.contactVisibility ?? 'MUTUAL_ACCEPT_ONLY',
      discoverableInSearch: profile.privacySettings?.discoverableInSearch ?? true,
    },
  };
}

export async function updateUserSettings(
  userId: string,
  input: {
    showPhotosToAll?: boolean;
    showHoroscopeToAll?: boolean;
    profileVisibility?: 'PUBLIC' | 'MEMBERS_ONLY' | 'HIDDEN';
    contactVisibility?: 'MUTUAL_ACCEPT_ONLY' | 'HIDDEN';
    discoverableInSearch?: boolean;
  },
): Promise<UserSettingsDTO> {
  const profile = await ensureProfile(userId);

  profile.privacySettings = {
    showPhotosToAll: input.showPhotosToAll ?? profile.privacySettings.showPhotosToAll,
    showHoroscopeToAll:
      input.showHoroscopeToAll ?? profile.privacySettings.showHoroscopeToAll,
    profileVisibility: input.profileVisibility ?? profile.privacySettings.profileVisibility,
    contactVisibility: input.contactVisibility ?? profile.privacySettings.contactVisibility,
    discoverableInSearch:
      input.discoverableInSearch ?? profile.privacySettings.discoverableInSearch,
  };
  await profile.save();

  await HoroscopeDetails.updateOne(
    { userId },
    { $set: { isPublic: profile.privacySettings.showHoroscopeToAll } },
  );

  return getUserSettings(userId);
}

export async function requestAccountDeactivation(
  userId: string,
  reason?: string,
): Promise<void> {
  const user = await User.findById(userId).select('+refreshTokens');
  if (!user) throw new AppError('User not found', 404);

  user.deactivationRequestedAt = new Date();
  user.deactivationReason = reason;
  user.isActive = false;
  const now = new Date();
  user.refreshTokens = (user.refreshTokens ?? []).map((t) =>
    t.revokedAt ? t : { ...t, revokedAt: now },
  );
  await user.save();

  await Profile.updateOne(
    { userId: user._id },
    { $set: { 'privacySettings.profileVisibility': 'HIDDEN', 'privacySettings.discoverableInSearch': false } },
  );

  await AdminLog.create({
    adminId: user._id as Types.ObjectId,
    action: 'USER_REQUESTED_DEACTIVATION',
    targetType: 'USER',
    targetId: String(user._id),
    details: { matrimonyId: user.matrimonyId },
  });
}

export async function getMemberDashboardSummary(
  userId: string,
  expectedPortalGender?: 'MALE' | 'FEMALE',
) {
  const user = await User.findById(userId);
  if (!user || user.isDeleted || user.isSuspended || !user.isActive) {
    throw new AppError('Account not found or inactive', 404);
  }

  // Enforce portal gender strictly from the DB user record
  if (expectedPortalGender && user.gender !== expectedPortalGender) {
    throw new AppError(
      `Access restricted: your account (${user.gender}) cannot access the ${expectedPortalGender} member dashboard.`,
      403,
    );
  }

  const profile = await getMyProfile(userId);
  const viewerObjId = new Types.ObjectId(userId);
  const oppositeGender = user.gender === 'MALE' ? 'FEMALE' : 'MALE';

  const blocks = await Block.find({
    $or: [{ blockerId: viewerObjId }, { blockedUserId: viewerObjId }],
  }).lean();

  const excludedIds = new Set<string>([userId]);
  for (const b of blocks) {
    excludedIds.add(String(b.blockerId));
    excludedIds.add(String(b.blockedUserId));
  }
  const excludedObjIds = Array.from(excludedIds).map((id) => new Types.ObjectId(id));

  const [
    interestsReceivedCount,
    interestsSentCount,
    acceptedInterestsCount,
    shortlistsCount,
    unreadNotificationsCount,
    matchesResult,
    recentlyJoinedDocs,
  ] = await Promise.all([
    Interest.countDocuments({ receiverId: viewerObjId, status: 'PENDING' }),
    Interest.countDocuments({ senderId: viewerObjId }),
    Interest.countDocuments({
      $or: [{ senderId: viewerObjId }, { receiverId: viewerObjId }],
      status: 'ACCEPTED',
    }),
    Shortlist.countDocuments({ userId: viewerObjId }),
    Notification.countDocuments({ userId: viewerObjId, isRead: false }),
    getRecommendedMatches(userId, 1, 4),
    Profile.find({
      userId: { $nin: excludedObjIds },
      gender: oppositeGender,
      approvalStatus: 'APPROVED',
      isDeleted: false,
      'privacySettings.profileVisibility': { $ne: 'HIDDEN' },
      'privacySettings.discoverableInSearch': { $ne: false },
    })
      .sort({ createdAt: -1 })
      .limit(4),
  ]);

  return {
    portalGender: user.gender,
    profile,
    verification: {
      isEmailVerified: user.isEmailVerified,
      isMobileVerified: user.isMobileVerified,
      isAdminVerified: profile.isVerified,
    },
    stats: {
      interestsReceivedCount,
      interestsSentCount,
      acceptedInterestsCount,
      shortlistsCount,
      unreadNotificationsCount,
    },
    recommendedMatches: matchesResult.items,
    recentlyJoinedProfiles: recentlyJoinedDocs.map(toPublicProfileDTO),
  };
}
