import { Types } from 'mongoose';
import { AppError } from '../middleware/errorHandler';
import {
  Block,
  HoroscopeDetails,
  Interest,
  Profile,
  TAMIL_RASIS,
  User,
} from '../models';
import { evaluateTenPorutham } from './porutham.service';

export async function getMyHoroscopeChart(userId: string) {
  const horoscope = await HoroscopeDetails.findOne({ userId });
  if (!horoscope) {
    return null;
  }

  const houses = TAMIL_RASIS.map((rasi) => ({
    rasi,
    planets: (horoscope.planetaryPositions ?? [])
      .filter((p) => p.rasi === rasi)
      .map((p) => p.planet),
  }));

  return {
    rasi: horoscope.rasi,
    nakshatra: horoscope.nakshatra,
    lagnam: horoscope.lagnam,
    dosham: horoscope.dosham,
    birthDate: horoscope.birthDate.toISOString().slice(0, 10),
    birthTime: horoscope.birthTime,
    birthPlace: horoscope.birthPlace,
    planetaryPositions: horoscope.planetaryPositions ?? [],
    houses,
  };
}

export async function getHoroscopeCompatibilityReport(
  viewerUserId: string,
  targetIdentifier: string,
) {
  const viewer = await User.findById(viewerUserId);
  if (!viewer) throw new AppError('User not found', 404);

  const profileQuery = Types.ObjectId.isValid(targetIdentifier)
    ? { $or: [{ _id: targetIdentifier }, { userId: targetIdentifier }] }
    : { matrimonyId: targetIdentifier.toUpperCase() };

  const targetProfile = await Profile.findOne({ ...profileQuery, isDeleted: false });
  if (!targetProfile) {
    throw new AppError('Target profile not found', 404);
  }

  const targetUserId = String(targetProfile.userId);
  if (targetUserId === viewerUserId) {
    throw new AppError('Cannot run compatibility comparison against your own profile', 400);
  }

  if (
    targetProfile.approvalStatus !== 'APPROVED' ||
    targetProfile.privacySettings?.profileVisibility === 'HIDDEN'
  ) {
    throw new AppError('Target profile is not available', 404);
  }

  const blockExists = await Block.findOne({
    $or: [
      { blockerId: viewerUserId, blockedUserId: targetUserId },
      { blockerId: targetUserId, blockedUserId: viewerUserId },
    ],
  }).lean();

  if (blockExists) {
    throw new AppError('Compatibility check is not permitted for blocked profiles', 403);
  }

  const [viewerHoro, targetHoro, acceptedInterest] = await Promise.all([
    HoroscopeDetails.findOne({ userId: viewerUserId }),
    HoroscopeDetails.findOne({ userId: targetUserId }),
    Interest.findOne({
      status: 'ACCEPTED',
      $or: [
        { senderId: viewerUserId, receiverId: targetUserId },
        { senderId: targetUserId, receiverId: viewerUserId },
      ],
    }).lean(),
  ]);

  const canViewTargetHoroscope = Boolean(
    targetHoro &&
      (targetHoro.isPublic ||
        targetProfile.privacySettings?.showHoroscopeToAll ||
        acceptedInterest),
  );

  if (targetHoro && !canViewTargetHoroscope) {
    throw new AppError(
      'Target member has restricted horoscope visibility. Mutual interest acceptance is required.',
      403,
    );
  }

  const viewerIsBride = viewer.gender === 'FEMALE';
  const brideHoro = viewerIsBride ? viewerHoro : targetHoro;
  const groomHoro = viewerIsBride ? targetHoro : viewerHoro;

  const porutham = evaluateTenPorutham(
    brideHoro ? { rasi: brideHoro.rasi, nakshatra: brideHoro.nakshatra, dosham: brideHoro.dosham } : null,
    groomHoro ? { rasi: groomHoro.rasi, nakshatra: groomHoro.nakshatra, dosham: groomHoro.dosham } : null,
  );

  return {
    target: {
      userId: targetUserId,
      matrimonyId: targetProfile.matrimonyId,
      fullName: targetProfile.fullName,
      gender: targetProfile.gender,
    },
    brideHoroscope: brideHoro
      ? {
          rasi: brideHoro.rasi,
          nakshatra: brideHoro.nakshatra,
          lagnam: brideHoro.lagnam,
          dosham: brideHoro.dosham,
        }
      : null,
    groomHoroscope: groomHoro
      ? {
          rasi: groomHoro.rasi,
          nakshatra: groomHoro.nakshatra,
          lagnam: groomHoro.lagnam,
          dosham: groomHoro.dosham,
        }
      : null,
    porutham,
  };
}
