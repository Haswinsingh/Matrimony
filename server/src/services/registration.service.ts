import { Types } from 'mongoose';
import { AppError } from '../middleware/errorHandler';
import {
  HoroscopeDetails,
  IHoroscopeDetails,
  IPartnerPreferences,
  IProfile,
  PartnerPreferences,
  Profile,
  User,
} from '../models';
import { validateUploadedFileSignature } from '../utils/fileSignature';
import { deleteFromCloudinary, uploadBufferToCloudinary } from './storage.service';

const MAX_PROFILE_PHOTOS = 5;

export interface RegistrationStatusDTO {
  matrimonyId: string;
  fullName: string;
  gender: 'MALE' | 'FEMALE';
  registrationStep: number;
  registrationCompleted: boolean;
  approvalStatus: string;
  profileCompletion: number;
  personalDetails?: {
    dateOfBirth?: string;
    age?: number;
    heightCm?: number;
    weightKg?: number;
    physicalStatus?: string;
    maritalStatus?: string;
    religion?: string;
    caste?: string;
    subCaste?: string;
    motherTongue?: string;
    nativePlace?: string;
    nativeDistrict?: string;
    currentLocation?: {
      city?: string;
      district?: string;
      state?: string;
      country: string;
    };
  };
  educationCareer?: {
    educationLevel?: string;
    education?: string;
    college?: string;
    occupation?: string;
    company?: string;
    annualIncomeInr?: number;
    workLocation?: string;
  };
  familyDetails?: IProfile['familyDetails'];
  horoscopeDetails?: {
    rasi: string;
    nakshatra: string;
    lagnam?: string;
    dosham: string;
    birthDate: string;
    birthTime: string;
    birthPlace: string;
    horoscopeDocumentUrl?: string;
  };
  partnerPreferences?: {
    ageRange: { min: number; max: number };
    heightRangeCm: { min: number; max: number };
    maritalStatuses: string[];
    religions: string[];
    castes: string[];
    motherTongues: string[];
    educations: string[];
    occupations: string[];
    minAnnualIncomeInr: number;
    locations: string[];
    doshamPreference: string;
  };
  photos: Array<{ url: string; publicId: string; isPrimary: boolean }>;
  termsAccepted: boolean;
}

export function calculateAgeFromDob(dob: Date): number {
  const today = new Date();
  let age = today.getUTCFullYear() - dob.getUTCFullYear();
  const m = today.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
}

function computeProfileCompletion(
  profile: IProfile | null,
  horoscope: IHoroscopeDetails | null,
  prefs: IPartnerPreferences | null,
): number {
  let score = 15; // Step 1 account created
  if (profile?.dateOfBirth && profile?.heightCm && profile?.religion && profile?.caste) {
    score += 20; // Step 2
  }
  if (profile?.education && profile?.occupation) {
    score += 15; // Step 3
  }
  if (profile?.familyDetails?.fatherOccupation || profile?.familyDetails?.familyType) {
    score += 15; // Step 4
  }
  if (horoscope?.rasi && horoscope?.nakshatra) {
    score += 15; // Step 5
  }
  if (prefs?.ageRange?.min && prefs?.ageRange?.max) {
    score += 10; // Step 6
  }
  if (profile?.photos && profile.photos.length > 0) {
    score += 10; // Step 7
  }
  return Math.min(100, score);
}

async function buildRegistrationDTO(userId: string): Promise<RegistrationStatusDTO> {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  const [profile, horoscope, prefs] = await Promise.all([
    Profile.findOne({ userId: user._id, isDeleted: false }),
    HoroscopeDetails.findOne({ userId: user._id }),
    PartnerPreferences.findOne({ userId: user._id }),
  ]);

  const completion = computeProfileCompletion(profile, horoscope, prefs);
  if (profile && profile.profileCompletion !== completion) {
    profile.profileCompletion = completion;
    await profile.save();
  }

  return {
    matrimonyId: user.matrimonyId,
    fullName: user.fullName,
    gender: user.gender,
    registrationStep: user.registrationStep,
    registrationCompleted: user.registrationCompleted,
    approvalStatus: profile?.approvalStatus ?? 'PENDING',
    profileCompletion: completion,
    ...(profile
      ? {
        personalDetails: {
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
        },
        educationCareer: {
          educationLevel: profile.educationLevel,
          education: profile.education,
          college: profile.college,
          occupation: profile.occupation,
          company: profile.company,
          annualIncomeInr: profile.annualIncomeInr,
          workLocation: profile.workLocation,
        },
        familyDetails: profile.familyDetails,
      }
      : {}),
    ...(horoscope
      ? {
        horoscopeDetails: {
          rasi: horoscope.rasi,
          nakshatra: horoscope.nakshatra,
          lagnam: horoscope.lagnam,
          dosham: horoscope.dosham,
          birthDate: horoscope.birthDate.toISOString().slice(0, 10),
          birthTime: horoscope.birthTime,
          birthPlace: horoscope.birthPlace,
          horoscopeDocumentUrl: horoscope.horoscopeDocumentUrl,
        },
      }
      : {}),
    ...(prefs
      ? {
        partnerPreferences: {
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
        },
      }
      : {}),
    photos: (profile?.photos ?? []).map((p) => ({
      url: p.url,
      publicId: p.publicId,
      isPrimary: p.isPrimary,
    })),
    termsAccepted: profile?.termsAccepted ?? false,
  };
}

export async function startRegistration(userId: string): Promise<RegistrationStatusDTO> {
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

  const prefs = await PartnerPreferences.findOne({ userId: user._id });
  if (!prefs) {
    await PartnerPreferences.create({ userId: user._id });
  }

  if (user.registrationStep < 2) {
    user.registrationStep = 2;
    await user.save();
  }

  return buildRegistrationDTO(userId);
}

export async function getRegistrationStatus(userId: string): Promise<RegistrationStatusDTO> {
  return buildRegistrationDTO(userId);
}

export async function saveRegistrationProgress(
  userId: string,
  step: number,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: Record<string, any>,
): Promise<RegistrationStatusDTO> {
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

  if (step === 2) {
    const dob = new Date(data.dateOfBirth);
    const age = calculateAgeFromDob(dob);
    if (age < 18 || age > 90) {
      throw new AppError('Member age must be between 18 and 90 years', 400);
    }
    profile.dateOfBirth = dob;
    profile.age = age;
    profile.heightCm = data.heightCm;
    profile.weightKg = data.weightKg;
    profile.physicalStatus = data.physicalStatus ?? 'NORMAL';
    profile.maritalStatus = data.maritalStatus;
    profile.religion = data.religion;
    profile.caste = data.caste;
    profile.subCaste = data.subCaste;
    profile.motherTongue = data.motherTongue ?? 'Tamil';
    profile.nativePlace = data.nativePlace;
    profile.nativeDistrict = data.nativeDistrict;
    profile.currentLocation = {
      country: data.country ?? 'India',
      state: data.state,
      district: data.district,
      city: data.city,
    };
    await profile.save();
  } else if (step === 3) {
    profile.educationLevel = data.educationLevel;
    profile.education = data.education;
    profile.college = data.college;
    profile.occupation = data.occupation;
    profile.company = data.company;
    profile.annualIncomeInr = data.annualIncomeInr ?? 0;
    profile.workLocation = data.workLocation;
    await profile.save();
  } else if (step === 4) {
    profile.familyDetails = {
      fatherName: data.fatherName,
      fatherOccupation: data.fatherOccupation,
      motherName: data.motherName,
      motherOccupation: data.motherOccupation,
      brothersCount: data.brothersCount ?? 0,
      sistersCount: data.sistersCount ?? 0,
      familyType: data.familyType,
      familyStatus: data.familyStatus,
      familyDescription: data.familyDescription,
    };
    if (data.nativeDistrict) {
      profile.nativeDistrict = data.nativeDistrict;
    }
    await profile.save();
  } else if (step === 5) {
    await HoroscopeDetails.findOneAndUpdate(
      { userId: user._id },
      {
        $set: {
          userId: user._id as Types.ObjectId,
          rasi: data.rasi,
          nakshatra: data.nakshatra,
          lagnam: data.lagnam,
          dosham: data.dosham ?? 'NONE',
          birthDate: new Date(data.birthDate),
          birthTime: data.birthTime,
          birthPlace: data.birthPlace,
        },
      },
      { upsert: true, new: true, runValidators: true },
    );
  } else if (step === 6) {
    let prefs = await PartnerPreferences.findOne({ userId: user._id });
    if (!prefs) {
      prefs = new PartnerPreferences({ userId: user._id as Types.ObjectId });
    }
    prefs.ageRange = data.ageRange;
    prefs.heightRangeCm = data.heightRangeCm;
    prefs.maritalStatuses = data.maritalStatuses ?? ['NEVER_MARRIED'];
    prefs.religions = data.religions ?? [];
    prefs.castes = data.castes ?? [];
    prefs.motherTongues = data.motherTongues ?? ['Tamil'];
    prefs.educations = data.educations ?? [];
    prefs.occupations = data.occupations ?? [];
    prefs.minAnnualIncomeInr = data.minAnnualIncomeInr ?? 0;
    prefs.locations = data.locations ?? [];
    prefs.doshamPreference = data.doshamPreference ?? 'ANY';
    await prefs.save();
  } else {
    throw new AppError('Invalid registration step', 400);
  }

  if (user.registrationStep < step + 1 && step < 8) {
    user.registrationStep = step + 1;
    await user.save();
  }

  return buildRegistrationDTO(userId);
}

export async function uploadProfilePhoto(
  userId: string,
  file: Express.Multer.File,
  isPrimary = false,
): Promise<RegistrationStatusDTO> {
  validateUploadedFileSignature(file.buffer, file.mimetype, false);

  const profile = await Profile.findOne({ userId, isDeleted: false });
  if (!profile) throw new AppError('Profile draft not found. Start registration first.', 404);

  if (profile.photos.length >= MAX_PROFILE_PHOTOS) {
    throw new AppError(`Maximum ${MAX_PROFILE_PHOTOS} profile photos allowed`, 400);
  }

  const uploaded = await uploadBufferToCloudinary(
    file.buffer,
    `tamil-matrimony/profiles/${userId}`,
    'image',
  );

  const shouldBePrimary = profile.photos.length === 0 || isPrimary;
  if (shouldBePrimary) {
    profile.photos.forEach((p) => {
      p.isPrimary = false;
    });
  }

  profile.photos.push({
    url: uploaded.url,
    publicId: uploaded.publicId,
    isPrimary: shouldBePrimary,
    isApproved: false,
  });

  await profile.save();
  return buildRegistrationDTO(userId);
}

export async function deleteProfilePhoto(
  userId: string,
  publicId: string,
): Promise<RegistrationStatusDTO> {
  const profile = await Profile.findOne({ userId, isDeleted: false });
  if (!profile) throw new AppError('Profile not found', 404);

  const target = profile.photos.find((p) => p.publicId === publicId);
  if (!target) {
    throw new AppError('Photo not found on your profile', 404);
  }

  await deleteFromCloudinary(publicId, 'image');
  profile.photos = profile.photos.filter((p) => p.publicId !== publicId);

  if (profile.photos.length > 0 && !profile.photos.some((p) => p.isPrimary)) {
    profile.photos[0].isPrimary = true;
  }

  await profile.save();
  return buildRegistrationDTO(userId);
}

export async function reorderProfilePhotos(
  userId: string,
  orderedPublicIds: string[],
): Promise<RegistrationStatusDTO> {
  const profile = await Profile.findOne({ userId, isDeleted: false });
  if (!profile) throw new AppError('Profile not found', 404);

  const photoMap = new Map(profile.photos.map((p) => [p.publicId, p]));
  const reordered = orderedPublicIds
    .map((id) => photoMap.get(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  if (reordered.length !== profile.photos.length) {
    throw new AppError('Ordered photo IDs do not match existing profile photos', 400);
  }

  reordered.forEach((p, idx) => {
    p.isPrimary = idx === 0;
  });

  profile.photos = reordered;
  await profile.save();
  return buildRegistrationDTO(userId);
}

export async function uploadHoroscopeDocument(
  userId: string,
  file: Express.Multer.File,
): Promise<RegistrationStatusDTO> {
  validateUploadedFileSignature(file.buffer, file.mimetype, true);

  const resourceType = file.mimetype === 'application/pdf' ? 'raw' : 'image';
  const uploaded = await uploadBufferToCloudinary(
    file.buffer,
    `tamil-matrimony/horoscopes/${userId}`,
    resourceType,
  );

  const existing = await HoroscopeDetails.findOne({ userId });
  if (existing?.horoscopeDocumentPublicId) {
    await deleteFromCloudinary(existing.horoscopeDocumentPublicId, resourceType).catch(() => { });
  }

  await HoroscopeDetails.findOneAndUpdate(
    { userId },
    {
      $set: {
        horoscopeDocumentUrl: uploaded.url,
        horoscopeDocumentPublicId: uploaded.publicId,
      },
    },
  );

  return buildRegistrationDTO(userId);
}

export async function submitRegistration(
  userId: string,
  acceptTerms: boolean,
): Promise<RegistrationStatusDTO> {
  if (!acceptTerms) {
    throw new AppError('You must accept the Terms & Conditions and Privacy Policy', 400);
  }

  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  const profile = await Profile.findOne({ userId: user._id, isDeleted: false });
  if (!profile) throw new AppError('Profile draft not found', 404);

  if (
    !profile.dateOfBirth ||
    !profile.heightCm ||
    !profile.maritalStatus ||
    !profile.religion ||
    !profile.caste
  ) {
    throw new AppError('Please complete Personal Details before submitting', 400);
  }

  if (!profile.education || !profile.occupation) {
    throw new AppError('Please complete Education & Career details before submitting', 400);
  }

  profile.termsAccepted = true;
  profile.termsAcceptedAt = new Date();
  profile.submittedAt = new Date();
  profile.approvalStatus = 'PENDING';
  await profile.save();

  user.registrationCompleted = true;
  user.registrationStep = 8;
  await user.save();

  return buildRegistrationDTO(userId);
}
