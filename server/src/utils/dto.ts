import type { IProfile } from '../models/Profile.model';
import type { IUser } from '../models/User.model';
import type { IPrivateProfile } from '../models/PrivateProfile.model';

export interface PublicProfileDTO {
  id: string;
  userId: string;
  matrimonyId: string;
  gender: IProfile['gender'];
  fullName: string;
  age: number;
  heightCm: number;
  maritalStatus: IProfile['maritalStatus'];
  religion: string;
  caste: string;
  subCaste?: string;
  motherTongue: string;
  nativeDistrict: string;
  currentLocation: IProfile['currentLocation'];
  education: string;
  occupation: string;
  annualIncomeInr: number;
  aboutMe?: string;
  photos: Array<{ url: string; isPrimary: boolean }>;
  isVerified: boolean;
  membershipTier: IProfile['membershipTier'];
  profileCompletion: number;
  horoscopeSummary?: {
    rasi?: string;
    nakshatra?: string;
    dosham?: string;
  };
}

export interface SafeUserDTO {
  id: string;
  matrimonyId: string;
  fullName: string;
  role: IUser['role'];
  gender: IUser['gender'];
  isEmailVerified: boolean;
  isMobileVerified: boolean;
  registrationStep: number;
  registrationCompleted: boolean;
}

export interface AuthorizedPrivateProfileDTO {
  primaryEmail: string;
  primaryMobile: string;
  alternateMobile?: string;
  whatsappNumber?: string;
  residentialAddress?: string;
  parentContactName?: string;
  parentContactNumber?: string;
}

/**
 * Maps a User document to a safe DTO, stripping passwordHash, refreshTokenHashes,
 * lockout fields, and internal flags.
 */
export function toSafeUserDTO(user: IUser): SafeUserDTO {
  return {
    id: String(user._id),
    matrimonyId: user.matrimonyId,
    fullName: user.fullName,
    role: user.role,
    gender: user.gender,
    isEmailVerified: user.isEmailVerified,
    isMobileVerified: user.isMobileVerified,
    registrationStep: user.registrationStep,
    registrationCompleted: user.registrationCompleted,
  };
}

/**
 * Maps a Profile document to a public DTO, stripping internal IDs, approval metadata,
 * Cloudinary publicId, and any private contact fields.
 */
export function toPublicProfileDTO(profile: IProfile): PublicProfileDTO {
  const visiblePhotos = profile.privacySettings?.showPhotosToAll
    ? profile.photos
        .filter((p) => p.isApproved)
        .map((p) => ({ url: p.url, isPrimary: p.isPrimary }))
    : [];

  return {
    id: String(profile._id),
    userId: String(profile.userId),
    matrimonyId: profile.matrimonyId,
    gender: profile.gender,
    fullName: profile.fullName,
    age: profile.age ?? 0,
    heightCm: profile.heightCm ?? 0,
    maritalStatus: profile.maritalStatus ?? 'NEVER_MARRIED',
    religion: profile.religion ?? '',
    caste: profile.caste ?? '',
    ...(profile.subCaste ? { subCaste: profile.subCaste } : {}),
    motherTongue: profile.motherTongue,
    nativeDistrict: profile.nativeDistrict ?? '',
    currentLocation: {
      city: profile.currentLocation?.city ?? '',
      state: profile.currentLocation?.state ?? '',
      country: profile.currentLocation?.country ?? 'India',
    },
    education: profile.education ?? '',
    occupation: profile.occupation ?? '',
    annualIncomeInr: profile.annualIncomeInr,
    ...(profile.aboutMe ? { aboutMe: profile.aboutMe } : {}),
    photos: visiblePhotos,
    isVerified: profile.isVerified,
    membershipTier: profile.membershipTier,
    profileCompletion: profile.profileCompletion,
  };
}

/**
 * Maps a PrivateProfile document for an authorized owner/recipient only,
 * stripping adminNotes and verification internals.
 */
export function toAuthorizedPrivateProfileDTO(
  privateProfile: IPrivateProfile,
): AuthorizedPrivateProfileDTO {
  return {
    primaryEmail: privateProfile.primaryEmail,
    primaryMobile: privateProfile.primaryMobile,
    ...(privateProfile.alternateMobile ? { alternateMobile: privateProfile.alternateMobile } : {}),
    ...(privateProfile.whatsappNumber ? { whatsappNumber: privateProfile.whatsappNumber } : {}),
    ...(privateProfile.residentialAddress
      ? { residentialAddress: privateProfile.residentialAddress }
      : {}),
    ...(privateProfile.parentContactName
      ? { parentContactName: privateProfile.parentContactName }
      : {}),
    ...(privateProfile.parentContactNumber
      ? { parentContactNumber: privateProfile.parentContactNumber }
      : {}),
  };
}
