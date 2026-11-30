import { Types } from 'mongoose';
import { AppError } from '../middleware/errorHandler';
import {
  Block,
  Interest,
  Notification,
  Profile,
  ProfileReport,
  ReportReason,
  Shortlist,
} from '../models';
import { toPublicProfileDTO } from '../utils/dto';

async function ensureNotBlocked(userA: string, userB: string): Promise<void> {
  const blocked = await Block.findOne({
    $or: [
      { blockerId: userA, blockedUserId: userB },
      { blockerId: userB, blockedUserId: userA },
    ],
  }).lean();

  if (blocked) {
    throw new AppError('Interaction is not permitted between blocked members', 403);
  }
}

async function ensureTargetApproved(targetUserId: string) {
  const profile = await Profile.findOne({
    userId: targetUserId,
    approvalStatus: 'APPROVED',
    isDeleted: false,
  });
  if (!profile) {
    throw new AppError('Target profile not found or not approved', 404);
  }
  return profile;
}

// --- SHORTLISTS ---
export async function addShortlist(userId: string, targetUserId: string) {
  if (userId === targetUserId) throw new AppError('Cannot shortlist your own profile', 400);
  await ensureNotBlocked(userId, targetUserId);
  await ensureTargetApproved(targetUserId);

  const existing = await Shortlist.findOne({ userId, targetUserId }).lean();
  if (existing) {
    throw new AppError('Profile is already in your shortlist', 409);
  }

  return Shortlist.create({
    userId: new Types.ObjectId(userId),
    targetUserId: new Types.ObjectId(targetUserId),
  });
}

export async function removeShortlist(userId: string, targetUserId: string) {
  const deleted = await Shortlist.findOneAndDelete({ userId, targetUserId });
  if (!deleted) throw new AppError('Shortlist entry not found', 404);
}

export async function listShortlists(userId: string, page = 1, limit = 12) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(24, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const [entries, total] = await Promise.all([
    Shortlist.find({ userId }).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).lean(),
    Shortlist.countDocuments({ userId }),
  ]);

  const targetIds = entries.map((e) => e.targetUserId);
  const profiles = await Profile.find({
    userId: { $in: targetIds },
    approvalStatus: 'APPROVED',
    isDeleted: false,
  });
  const profileMap = new Map(profiles.map((p) => [String(p.userId), toPublicProfileDTO(p)]));

  return {
    items: entries
      .map((e) => ({
        id: String(e._id),
        targetUserId: String(e.targetUserId),
        createdAt: e.createdAt,
        profile: profileMap.get(String(e.targetUserId)) ?? null,
      }))
      .filter((item) => item.profile !== null),
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

// --- INTERESTS ---
export async function sendInterest(senderId: string, receiverId: string, message?: string) {
  if (senderId === receiverId) throw new AppError('Cannot send interest to yourself', 400);
  await ensureNotBlocked(senderId, receiverId);
  await ensureTargetApproved(receiverId);

  const existingActive = await Interest.findOne({
    senderId,
    receiverId,
    status: { $in: ['PENDING', 'ACCEPTED'] },
  }).lean();

  if (existingActive) {
    throw new AppError('An active interest already exists for this profile', 409);
  }

  const senderProfile = await Profile.findOne({ userId: senderId }).lean();
  const interest = await Interest.create({
    senderId: new Types.ObjectId(senderId),
    receiverId: new Types.ObjectId(receiverId),
    status: 'PENDING',
    message,
  });

  await Notification.create({
    userId: new Types.ObjectId(receiverId),
    type: 'INTEREST_RECEIVED',
    title: 'New Interest Received',
    message: `${senderProfile?.matrimonyId ?? 'A member'} has sent you an interest.`,
    relatedUserId: new Types.ObjectId(senderId),
  });

  return interest;
}

export async function withdrawInterest(senderId: string, interestId: string) {
  const interest = await Interest.findById(interestId);
  if (!interest) throw new AppError('Interest not found', 404);
  if (String(interest.senderId) !== senderId) {
    throw new AppError('Forbidden: you can only withdraw your own interest', 403);
  }
  if (interest.status !== 'PENDING') {
    throw new AppError('Only pending interests can be withdrawn', 400);
  }

  interest.status = 'WITHDRAWN';
  interest.respondedAt = new Date();
  await interest.save();

  await Notification.create({
    userId: interest.receiverId,
    type: 'INTEREST_WITHDRAWN',
    title: 'Interest Withdrawn',
    message: 'A pending interest was withdrawn by the sender.',
    relatedUserId: interest.senderId,
  });

  return interest;
}

export async function respondToInterest(
  receiverId: string,
  interestId: string,
  decision: 'ACCEPTED' | 'REJECTED',
) {
  const interest = await Interest.findById(interestId);
  if (!interest) throw new AppError('Interest not found', 404);
  if (String(interest.receiverId) !== receiverId) {
    throw new AppError('Forbidden: only the recipient can respond to this interest', 403);
  }
  if (interest.status !== 'PENDING') {
    throw new AppError('This interest has already been responded to', 400);
  }

  await ensureNotBlocked(String(interest.senderId), receiverId);

  interest.status = decision;
  interest.respondedAt = new Date();
  await interest.save();

  const receiverProfile = await Profile.findOne({ userId: receiverId }).lean();
  await Notification.create({
    userId: interest.senderId,
    type: decision === 'ACCEPTED' ? 'INTEREST_ACCEPTED' : 'INTEREST_REJECTED',
    title: decision === 'ACCEPTED' ? 'Interest Accepted' : 'Interest Declined',
    message:
      decision === 'ACCEPTED'
        ? `${receiverProfile?.matrimonyId ?? 'A member'} accepted your interest.`
        : `${receiverProfile?.matrimonyId ?? 'A member'} declined your interest.`,
    relatedUserId: interest.receiverId,
  });

  return interest;
}

export async function listInterests(
  userId: string,
  direction: 'sent' | 'received',
  page = 1,
  limit = 12,
) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(24, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const filter = direction === 'sent' ? { senderId: userId } : { receiverId: userId };

  const [items, total] = await Promise.all([
    Interest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).lean(),
    Interest.countDocuments(filter),
  ]);

  const otherIds = items.map((i) => (direction === 'sent' ? i.receiverId : i.senderId));
  const profiles = await Profile.find({ userId: { $in: otherIds }, isDeleted: false });
  const profileMap = new Map(profiles.map((p) => [String(p.userId), toPublicProfileDTO(p)]));

  return {
    items: items.map((i) => {
      const otherId = String(direction === 'sent' ? i.receiverId : i.senderId);
      return {
        id: String(i._id),
        status: i.status,
        message: i.message,
        createdAt: i.createdAt,
        respondedAt: i.respondedAt,
        otherUserId: otherId,
        profile: profileMap.get(otherId) ?? null,
      };
    }),
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

// --- BLOCKS ---
export async function blockMember(blockerId: string, blockedUserId: string) {
  if (blockerId === blockedUserId) throw new AppError('Cannot block yourself', 400);

  const existing = await Block.findOne({ blockerId, blockedUserId }).lean();
  if (existing) return existing;

  const block = await Block.create({
    blockerId: new Types.ObjectId(blockerId),
    blockedUserId: new Types.ObjectId(blockedUserId),
  });

  // Cancel any pending interests between the two users
  await Interest.updateMany(
    {
      $or: [
        { senderId: blockerId, receiverId: blockedUserId, status: 'PENDING' },
        { senderId: blockedUserId, receiverId: blockerId, status: 'PENDING' },
      ],
    },
    { $set: { status: 'WITHDRAWN', respondedAt: new Date() } },
  );

  return block;
}

export async function unblockMember(blockerId: string, blockedUserId: string) {
  const removed = await Block.findOneAndDelete({ blockerId, blockedUserId });
  if (!removed) throw new AppError('Block record not found', 404);
}

export async function listBlockedMembers(blockerId: string) {
  const blocks = await Block.find({ blockerId }).sort({ createdAt: -1 }).lean();
  const blockedIds = blocks.map((b) => b.blockedUserId);
  const profiles = await Profile.find({ userId: { $in: blockedIds } });
  const profileMap = new Map(profiles.map((p) => [String(p.userId), toPublicProfileDTO(p)]));

  return blocks.map((b) => ({
    id: String(b._id),
    blockedUserId: String(b.blockedUserId),
    createdAt: b.createdAt,
    profile: profileMap.get(String(b.blockedUserId)) ?? null,
  }));
}

// --- REPORTS ---
export async function reportMember(
  reporterId: string,
  reportedUserId: string,
  reason: ReportReason,
  details?: string,
) {
  if (reporterId === reportedUserId) throw new AppError('Cannot report yourself', 400);

  const existingPending = await ProfileReport.findOne({
    reporterId,
    reportedUserId,
    status: 'PENDING',
  }).lean();

  if (existingPending) {
    throw new AppError('You already have a pending report for this profile', 409);
  }

  return ProfileReport.create({
    reporterId: new Types.ObjectId(reporterId),
    reportedUserId: new Types.ObjectId(reportedUserId),
    reason,
    details,
    status: 'PENDING',
  });
}
