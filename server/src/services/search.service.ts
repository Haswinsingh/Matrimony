import { Types } from 'mongoose';
import { AppError } from '../middleware/errorHandler';
import {
  Block,
  HoroscopeDetails,
  Interest,
  PartnerPreferences,
  PrivateProfile,
  Profile,
  Shortlist,
  User,
} from '../models';
import { PublicProfileDTO, toAuthorizedPrivateProfileDTO, toPublicProfileDTO } from '../utils/dto';
import { MatchEvaluation, evaluatePreferenceMatch } from './matching.service';

export interface SearchFiltersInput {
  gender?: 'MALE' | 'FEMALE';
  ageMin?: number;
  ageMax?: number;
  heightMin?: number;
  heightMax?: number;
  religion?: string;
  caste?: string;
  motherTongue?: string;
  maritalStatus?: string;
  education?: string;
  occupation?: string;
  minIncome?: number;
  country?: string;
  state?: string;
  district?: string;
  city?: string;
  rasi?: string;
  nakshatra?: string;
  dosham?: string;
  sort?: 'newest' | 'age_asc' | 'age_desc' | 'income_desc';
  page?: number;
  limit?: number;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function getBlockedUserIds(viewerUserId: string): Promise<Types.ObjectId[]> {
  const viewerObjId = new Types.ObjectId(viewerUserId);
  const blocks = await Block.find({
    $or: [{ blockerId: viewerObjId }, { blockedUserId: viewerObjId }],
  }).lean();

  const ids = new Set<string>();
  for (const b of blocks) {
    if (String(b.blockerId) !== viewerUserId) ids.add(String(b.blockerId));
    if (String(b.blockedUserId) !== viewerUserId) ids.add(String(b.blockedUserId));
  }
  return Array.from(ids).map((id) => new Types.ObjectId(id));
}

export async function searchPartnerProfiles(
  viewerUserId: string,
  filters: SearchFiltersInput,
) {
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(24, Math.max(1, filters.limit ?? 12));
  const skip = (page - 1) * limit;

  const blockedIds = await getBlockedUserIds(viewerUserId);
  const excludedUserIds = [new Types.ObjectId(viewerUserId), ...blockedIds];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const query: Record<string, any> = {
    userId: { $nin: excludedUserIds },
    approvalStatus: 'APPROVED',
    isDeleted: false,
    'privacySettings.profileVisibility': { $ne: 'HIDDEN' },
    'privacySettings.discoverableInSearch': { $ne: false },
  };

  if (filters.gender) query.gender = filters.gender;
  if (filters.ageMin !== undefined || filters.ageMax !== undefined) {
    query.age = {
      ...(filters.ageMin !== undefined ? { $gte: filters.ageMin } : {}),
      ...(filters.ageMax !== undefined ? { $lte: filters.ageMax } : {}),
    };
  }
  if (filters.heightMin !== undefined || filters.heightMax !== undefined) {
    query.heightCm = {
      ...(filters.heightMin !== undefined ? { $gte: filters.heightMin } : {}),
      ...(filters.heightMax !== undefined ? { $lte: filters.heightMax } : {}),
    };
  }
  if (filters.religion) {
    query.religion = new RegExp(`^${escapeRegex(filters.religion)}$`, 'i');
  }
  if (filters.caste) {
    query.caste = new RegExp(escapeRegex(filters.caste), 'i');
  }
  if (filters.motherTongue) {
    query.motherTongue = new RegExp(`^${escapeRegex(filters.motherTongue)}$`, 'i');
  }
  if (filters.maritalStatus) {
    query.maritalStatus = filters.maritalStatus;
  }
  if (filters.education) {
    query.education = new RegExp(escapeRegex(filters.education), 'i');
  }
  if (filters.occupation) {
    query.occupation = new RegExp(escapeRegex(filters.occupation), 'i');
  }
  if (filters.minIncome !== undefined) {
    query.annualIncomeInr = { $gte: filters.minIncome };
  }
  if (filters.country) {
    query['currentLocation.country'] = new RegExp(escapeRegex(filters.country), 'i');
  }
  if (filters.state) {
    query['currentLocation.state'] = new RegExp(escapeRegex(filters.state), 'i');
  }
  if (filters.district) {
    query['currentLocation.district'] = new RegExp(escapeRegex(filters.district), 'i');
  }
  if (filters.city) {
    query['currentLocation.city'] = new RegExp(escapeRegex(filters.city), 'i');
  }

  // Optional horoscope filters
  if (filters.rasi || filters.nakshatra || filters.dosham) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const horoQuery: Record<string, any> = { isPublic: true };
    if (filters.rasi) horoQuery.rasi = filters.rasi;
    if (filters.nakshatra) horoQuery.nakshatra = filters.nakshatra;
    if (filters.dosham) horoQuery.dosham = filters.dosham;

    const matchingHoroscopes = await HoroscopeDetails.find(horoQuery).select('userId').lean();
    const horoUserIds = matchingHoroscopes.map((h) => h.userId);
    query.userId = { $in: horoUserIds, $nin: excludedUserIds };
  }

  const sortMap: Record<string, Record<string, 1 | -1>> = {
    newest: { createdAt: -1 },
    age_asc: { age: 1 },
    age_desc: { age: -1 },
    income_desc: { annualIncomeInr: -1 },
  };
  const sortOption = sortMap[filters.sort ?? 'newest'] ?? { createdAt: -1 };

  const [profiles, total] = await Promise.all([
    Profile.find(query).sort(sortOption).skip(skip).limit(limit),
    Profile.countDocuments(query),
  ]);

  const profileUserIds = profiles.map((p) => p.userId);
  const horoscopes =
    profileUserIds.length > 0
      ? await HoroscopeDetails.find({ userId: { $in: profileUserIds } }).lean()
      : [];
  const horoMap = new Map(horoscopes.map((h) => [String(h.userId), h]));

  const items = profiles.map((profile) => {
    const dto = toPublicProfileDTO(profile);
    const horo = horoMap.get(String(profile.userId));
    const canShowHoro =
      horo && (horo.isPublic || profile.privacySettings?.showHoroscopeToAll);
    return {
      ...dto,
      ...(canShowHoro
        ? {
            horoscopeSummary: {
              ...(horo.rasi ? { rasi: horo.rasi } : {}),
              ...(horo.nakshatra ? { nakshatra: horo.nakshatra } : {}),
              ...(horo.dosham ? { dosham: horo.dosham } : {}),
            },
          }
        : {}),
    };
  });

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getRecommendedMatches(
  viewerUserId: string,
  page = 1,
  limit = 12,
): Promise<{
  items: Array<{ profile: PublicProfileDTO; match: MatchEvaluation }>;
  meta: { page: number; limit: number; total: number; totalPages: number };
}> {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(24, Math.max(1, limit));

  const [viewer, prefs, blockedIds] = await Promise.all([
    User.findById(viewerUserId),
    PartnerPreferences.findOne({ userId: viewerUserId }),
    getBlockedUserIds(viewerUserId),
  ]);

  if (!viewer) throw new AppError('User not found', 404);

  const preferredGender = viewer.gender === 'MALE' ? 'FEMALE' : 'MALE';
  const excludedUserIds = [new Types.ObjectId(viewerUserId), ...blockedIds];

  const candidates = await Profile.find({
    userId: { $nin: excludedUserIds },
    gender: preferredGender,
    approvalStatus: 'APPROVED',
    isDeleted: false,
    'privacySettings.profileVisibility': { $ne: 'HIDDEN' },
    'privacySettings.discoverableInSearch': { $ne: false },
  }).limit(100);

  const candidateUserIds = candidates.map((c) => c.userId);
  const horoscopes = await HoroscopeDetails.find({
    userId: { $in: candidateUserIds },
  });
  const horoMap = new Map(horoscopes.map((h) => [String(h.userId), h]));

  const scored = candidates
    .map((candidate) => {
      const horo = horoMap.get(String(candidate.userId)) ?? null;
      const match = evaluatePreferenceMatch(prefs, candidate, horo);
      return {
        profile: toPublicProfileDTO(candidate),
        match,
      };
    })
    .sort((a, b) => b.match.matchPercentage - a.match.matchPercentage);

  const total = scored.length;
  const start = (safePage - 1) * safeLimit;

  return {
    items: scored.slice(start, start + safeLimit),
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function getProfileDetailsById(viewerUserId: string, identifier: string) {
  const query = Types.ObjectId.isValid(identifier)
    ? { $or: [{ _id: identifier }, { userId: identifier }] }
    : { matrimonyId: identifier.toUpperCase() };

  const profile = await Profile.findOne({ ...query, isDeleted: false });
  if (!profile) {
    throw new AppError('Profile not found', 404);
  }

  const targetUserId = String(profile.userId);
  const isOwner = targetUserId === viewerUserId;

  if (!isOwner) {
    if (profile.approvalStatus !== 'APPROVED' || profile.privacySettings?.profileVisibility === 'HIDDEN') {
      throw new AppError('Profile is not available', 404);
    }

    const blockExists = await Block.findOne({
      $or: [
        { blockerId: viewerUserId, blockedUserId: targetUserId },
        { blockerId: targetUserId, blockedUserId: viewerUserId },
      ],
    }).lean();

    if (blockExists) {
      throw new AppError('Profile is not available', 403);
    }
  }

  const [prefs, horo, shortlist, sentInterest, receivedInterest] = await Promise.all([
    PartnerPreferences.findOne({ userId: viewerUserId }),
    HoroscopeDetails.findOne({ userId: targetUserId }),
    Shortlist.findOne({ userId: viewerUserId, targetUserId }).lean(),
    Interest.findOne({ senderId: viewerUserId, receiverId: targetUserId }).sort({ createdAt: -1 }).lean(),
    Interest.findOne({ senderId: targetUserId, receiverId: viewerUserId }).sort({ createdAt: -1 }).lean(),
  ]);

  const hasMutualAcceptedInterest =
    sentInterest?.status === 'ACCEPTED' || receivedInterest?.status === 'ACCEPTED';

  const canViewHoroscope =
    isOwner || Boolean(horo && (horo.isPublic || profile.privacySettings?.showHoroscopeToAll || hasMutualAcceptedInterest));

  const canViewContact =
    isOwner ||
    (hasMutualAcceptedInterest &&
      profile.privacySettings?.contactVisibility !== 'HIDDEN');

  let privateContact = undefined;
  if (canViewContact) {
    const priv = await PrivateProfile.findOne({ userId: targetUserId });
    if (priv) {
      privateContact = toAuthorizedPrivateProfileDTO(priv);
    }
  }

  const match = isOwner ? null : evaluatePreferenceMatch(prefs, profile, horo);

  return {
    profile: {
      ...toPublicProfileDTO(profile),
      userId: targetUserId,
      nativePlace: profile.nativePlace,
      educationLevel: profile.educationLevel,
      college: profile.college,
      company: profile.company,
      workLocation: profile.workLocation,
      familyDetails: profile.familyDetails,
    },
    horoscope: canViewHoroscope && horo
      ? {
          rasi: horo.rasi,
          nakshatra: horo.nakshatra,
          lagnam: horo.lagnam,
          dosham: horo.dosham,
          birthPlace: horo.birthPlace,
        }
      : null,
    privateContact,
    match,
    interaction: {
      isShortlisted: Boolean(shortlist),
      sentInterestStatus: sentInterest?.status ?? null,
      sentInterestId: sentInterest ? String(sentInterest._id) : null,
      receivedInterestStatus: receivedInterest?.status ?? null,
      receivedInterestId: receivedInterest ? String(receivedInterest._id) : null,
    },
  };
}
