import { Types } from 'mongoose';
import { AppError } from '../middleware/errorHandler';
import {
  AdminLog,
  HoroscopeDetails,
  Notification,
  Profile,
  ProfileReport,
  User,
  generateMatrimonyId,
} from '../models';
import { hashPassword } from './auth.service';

export interface RequestMetadata {
  ipAddress?: string;
  userAgent?: string;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function recordAdminLog(params: {
  adminId: string;
  action: string;
  targetType: 'USER' | 'PROFILE' | 'PAYMENT' | 'REPORT' | 'SYSTEM';
  targetId?: string;
  previousState?: Record<string, unknown>;
  newState?: Record<string, unknown>;
  reason?: string;
  details?: Record<string, unknown>;
  meta?: RequestMetadata;
}) {
  await AdminLog.create({
    adminId: new Types.ObjectId(params.adminId),
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId,
    previousState: params.previousState,
    newState: params.newState,
    reason: params.reason,
    details: params.details,
    ipAddress: params.meta?.ipAddress,
    userAgent: params.meta?.userAgent,
  });
}

export async function getAdminDashboardAnalytics() {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalMembers,
    maleMembers,
    femaleMembers,
    pendingApprovals,
    approvedProfiles,
    rejectedProfiles,
    suspendedMembers,
    newRegistrations,
    activeMemberships,
    pendingReports,
    recentLogs,
  ] = await Promise.all([
    User.countDocuments({ role: 'USER', isDeleted: false }),
    User.countDocuments({ role: 'USER', gender: 'MALE', isDeleted: false }),
    User.countDocuments({ role: 'USER', gender: 'FEMALE', isDeleted: false }),
    Profile.countDocuments({ approvalStatus: 'PENDING', isDeleted: false }),
    Profile.countDocuments({ approvalStatus: 'APPROVED', isDeleted: false }),
    Profile.countDocuments({ approvalStatus: 'REJECTED', isDeleted: false }),
    User.countDocuments({ role: 'USER', isSuspended: true, isDeleted: false }),
    User.countDocuments({
      role: 'USER',
      isDeleted: false,
      createdAt: { $gte: thirtyDaysAgo },
    }),
    Profile.countDocuments({
      membershipTier: { $in: ['BASIC', 'PREMIUM', 'PREMIUM_PLUS'] },
      isDeleted: false,
    }),
    ProfileReport.countDocuments({ status: 'PENDING' }),
    AdminLog.find().sort({ createdAt: -1 }).limit(10).lean(),
  ]);

  return {
    stats: {
      totalMembers,
      maleMembers,
      femaleMembers,
      pendingApprovals,
      approvedProfiles,
      rejectedProfiles,
      suspendedMembers,
      newRegistrations,
      activeMemberships,
      pendingReports,
    },
    recentActivities: recentLogs.map((l) => ({
      id: String(l._id),
      adminId: String(l.adminId),
      action: l.action,
      targetType: l.targetType,
      targetId: l.targetId,
      reason: l.reason,
      createdAt: l.createdAt,
    })),
  };
}

export interface AdminMemberFilters {
  q?: string;
  gender?: 'MALE' | 'FEMALE';
  approvalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  location?: string;
  dateFrom?: string;
  dateTo?: string;
  deactivationOnly?: boolean;
  page?: number;
  limit?: number;
}

export async function listAdminMembers(filters: AdminMemberFilters) {
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(50, Math.max(1, filters.limit ?? 15));
  const skip = (page - 1) * limit;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const profileQuery: Record<string, any> = { isDeleted: false };

  if (filters.q) {
    const rx = new RegExp(escapeRegex(filters.q.trim()), 'i');
    profileQuery.$or = [{ matrimonyId: rx }, { fullName: rx }];
  }
  if (filters.gender) profileQuery.gender = filters.gender;
  if (filters.approvalStatus) profileQuery.approvalStatus = filters.approvalStatus;
  if (filters.location) {
    const locRx = new RegExp(escapeRegex(filters.location.trim()), 'i');
    profileQuery.$and = [
      ...(profileQuery.$and ?? []),
      {
        $or: [
          { 'currentLocation.city': locRx },
          { 'currentLocation.state': locRx },
          { nativeDistrict: locRx },
        ],
      },
    ];
  }
  if (filters.dateFrom || filters.dateTo) {
    profileQuery.createdAt = {
      ...(filters.dateFrom ? { $gte: new Date(filters.dateFrom) } : {}),
      ...(filters.dateTo ? { $lte: new Date(filters.dateTo) } : {}),
    };
  }

  if (filters.deactivationOnly) {
    const deactUsers = await User.find({
      role: 'USER',
      deactivationRequestedAt: { $exists: true },
    })
      .select('_id')
      .lean();
    profileQuery.userId = { $in: deactUsers.map((u) => u._id) };
  }

  const [profiles, total] = await Promise.all([
    Profile.find(profileQuery).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Profile.countDocuments(profileQuery),
  ]);

  const userIds = profiles.map((p) => p.userId);
  const users = await User.find({ _id: { $in: userIds } }).lean();
  const userMap = new Map(users.map((u) => [String(u._id), u]));

  return {
    items: profiles.map((p) => {
      const u = userMap.get(String(p.userId));
      return {
        userId: String(p.userId),
        profileId: String(p._id),
        matrimonyId: p.matrimonyId,
        fullName: p.fullName,
        gender: p.gender,
        age: p.age,
        location: `${p.currentLocation?.city ?? ''}, ${p.currentLocation?.state ?? ''}`,
        approvalStatus: p.approvalStatus,
        isVerified: p.isVerified,
        isSuspended: u?.isSuspended ?? false,
        isActive: u?.isActive ?? true,
        deactivationRequestedAt: u?.deactivationRequestedAt ?? null,
        membershipTier: p.membershipTier,
        profileCompletion: p.profileCompletion,
        createdAt: p.createdAt,
      };
    }),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function listPendingApprovals(page = 1, limit = 15) {
  return listAdminMembers({ approvalStatus: 'PENDING', page, limit });
}

export async function getAdminMemberDetails(targetUserId: string) {
  const query = Types.ObjectId.isValid(targetUserId)
    ? { $or: [{ userId: targetUserId }, { _id: targetUserId }] }
    : { matrimonyId: targetUserId.toUpperCase() };

  const profile = await Profile.findOne({ ...query, isDeleted: false }).lean();
  if (!profile) throw new AppError('Member profile not found', 404);

  const [user, horoscope] = await Promise.all([
    User.findById(profile.userId).lean(),
    HoroscopeDetails.findOne({ userId: profile.userId }).lean(),
  ]);

  if (!user) throw new AppError('Member user record not found', 404);

  return {
    user: {
      id: String(user._id),
      matrimonyId: user.matrimonyId,
      fullName: user.fullName,
      role: user.role,
      gender: user.gender,
      isEmailVerified: user.isEmailVerified,
      isMobileVerified: user.isMobileVerified,
      isActive: user.isActive,
      isSuspended: user.isSuspended,
      deactivationRequestedAt: user.deactivationRequestedAt,
      deactivationReason: user.deactivationReason,
      createdAt: user.createdAt,
    },
    profile: {
      id: String(profile._id),
      matrimonyId: profile.matrimonyId,
      fullName: profile.fullName,
      gender: profile.gender,
      age: profile.age,
      heightCm: profile.heightCm,
      maritalStatus: profile.maritalStatus,
      religion: profile.religion,
      caste: profile.caste,
      motherTongue: profile.motherTongue,
      nativeDistrict: profile.nativeDistrict,
      currentLocation: profile.currentLocation,
      education: profile.education,
      occupation: profile.occupation,
      annualIncomeInr: profile.annualIncomeInr,
      familyDetails: profile.familyDetails,
      aboutMe: profile.aboutMe,
      photos: profile.photos,
      approvalStatus: profile.approvalStatus,
      rejectionReason: profile.rejectionReason,
      correctionNote: profile.correctionNote,
      isVerified: profile.isVerified,
      verificationEvidence: profile.verificationEvidence,
      verifiedAt: profile.verifiedAt,
      membershipTier: profile.membershipTier,
      profileCompletion: profile.profileCompletion,
      reviewHistory: profile.reviewHistory ?? [],
    },
    horoscope: horoscope
      ? {
          rasi: horoscope.rasi,
          nakshatra: horoscope.nakshatra,
          lagnam: horoscope.lagnam,
          dosham: horoscope.dosham,
          birthPlace: horoscope.birthPlace,
          isPublic: horoscope.isPublic,
        }
      : null,
  };
}

export async function processProfileApproval(
  adminId: string,
  targetUserId: string,
  decision: 'APPROVED' | 'REJECTED' | 'CORRECTION_REQUESTED',
  reason?: string,
  internalNote?: string,
  meta?: RequestMetadata,
) {
  const profile = await Profile.findOne({ userId: targetUserId, isDeleted: false });
  if (!profile) throw new AppError('Member profile not found', 404);

  const prevStatus = profile.approvalStatus;
  if (decision === 'APPROVED') {
    profile.approvalStatus = 'APPROVED';
    profile.rejectionReason = undefined;
    profile.correctionNote = undefined;
  } else if (decision === 'REJECTED') {
    if (!reason) throw new AppError('Rejection reason is required', 400);
    profile.approvalStatus = 'REJECTED';
    profile.rejectionReason = reason;
  } else {
    if (!reason) throw new AppError('Correction instructions are required', 400);
    profile.approvalStatus = 'PENDING';
    profile.correctionNote = reason;
  }

  profile.reviewHistory.push({
    action: decision,
    reason,
    internalNote,
    adminId: new Types.ObjectId(adminId),
    createdAt: new Date(),
  });
  await profile.save();

  await Notification.create({
    userId: profile.userId,
    type: 'SYSTEM',
    title:
      decision === 'APPROVED'
        ? 'Profile Approved'
        : decision === 'REJECTED'
          ? 'Profile Review Update'
          : 'Profile Corrections Requested',
    message:
      decision === 'APPROVED'
        ? 'Your Matrimony profile has been approved and is now discoverable.'
        : reason ?? 'Please review your profile details.',
  });

  await recordAdminLog({
    adminId,
    action: `PROFILE_${decision}`,
    targetType: 'PROFILE',
    targetId: String(profile.userId),
    previousState: { approvalStatus: prevStatus },
    newState: { approvalStatus: profile.approvalStatus },
    reason,
    meta,
  });

  return profile;
}

export async function suspendOrRestoreMember(
  adminId: string,
  targetUserId: string,
  action: 'SUSPEND' | 'RESTORE',
  reason: string,
  meta?: RequestMetadata,
) {
  const user = await User.findById(targetUserId).select('+refreshTokens');
  if (!user || user.isDeleted) throw new AppError('Member not found', 404);
  if (user.role !== 'USER') {
    throw new AppError('Use administrator management for privileged accounts', 403);
  }

  const profile = await Profile.findOne({ userId: user._id, isDeleted: false });
  const prevState = {
    isSuspended: user.isSuspended,
    approvalStatus: profile?.approvalStatus,
  };

  if (action === 'SUSPEND') {
    user.isSuspended = true;
    const now = new Date();
    user.refreshTokens = (user.refreshTokens ?? []).map((t) =>
      t.revokedAt ? t : { ...t, revokedAt: now },
    );
    if (profile) {
      profile.approvalStatus = 'SUSPENDED';
      profile.reviewHistory.push({
        action: 'SUSPENDED',
        reason,
        adminId: new Types.ObjectId(adminId),
        createdAt: now,
      });
      await profile.save();
    }
  } else {
    user.isSuspended = false;
    user.isActive = true;
    if (profile) {
      profile.approvalStatus = 'APPROVED';
      profile.reviewHistory.push({
        action: 'RESTORED',
        reason,
        adminId: new Types.ObjectId(adminId),
        createdAt: new Date(),
      });
      await profile.save();
    }
  }
  await user.save();

  await recordAdminLog({
    adminId,
    action: action === 'SUSPEND' ? 'MEMBER_SUSPENDED' : 'MEMBER_RESTORED',
    targetType: 'USER',
    targetId: String(user._id),
    previousState: prevState,
    newState: {
      isSuspended: user.isSuspended,
      approvalStatus: profile?.approvalStatus,
    },
    reason,
    meta,
  });

  return { userId: String(user._id), isSuspended: user.isSuspended };
}

export async function verifyMemberProfile(
  adminId: string,
  targetUserId: string,
  evidence: string,
  internalNote?: string,
  meta?: RequestMetadata,
) {
  const profile = await Profile.findOne({ userId: targetUserId, isDeleted: false });
  if (!profile) throw new AppError('Member profile not found', 404);

  const prevVerified = profile.isVerified;
  profile.isVerified = true;
  profile.verificationEvidence = evidence;
  profile.verifiedAt = new Date();
  profile.verifiedBy = new Types.ObjectId(adminId);
  profile.reviewHistory.push({
    action: 'VERIFIED',
    reason: evidence,
    internalNote,
    adminId: new Types.ObjectId(adminId),
    createdAt: new Date(),
  });
  await profile.save();

  await recordAdminLog({
    adminId,
    action: 'PROFILE_MANUAL_VERIFIED',
    targetType: 'PROFILE',
    targetId: String(profile.userId),
    previousState: { isVerified: prevVerified },
    newState: { isVerified: true, verificationEvidence: evidence },
    reason: evidence,
    meta,
  });

  return profile;
}

export async function listAdminReports(status?: string, page = 1, limit = 15) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const filter = status ? { status } : {};
  const [reports, total] = await Promise.all([
    ProfileReport.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).lean(),
    ProfileReport.countDocuments(filter),
  ]);

  const userIds = Array.from(
    new Set(reports.flatMap((r) => [String(r.reporterId), String(r.reportedUserId)])),
  );
  const profiles = await Profile.find({ userId: { $in: userIds } })
    .select('userId matrimonyId fullName')
    .lean();
  const profileMap = new Map(profiles.map((p) => [String(p.userId), p]));

  return {
    items: reports.map((r) => {
      const reporter = profileMap.get(String(r.reporterId));
      const reported = profileMap.get(String(r.reportedUserId));
      return {
        id: String(r._id),
        reason: r.reason,
        details: r.details,
        status: r.status,
        resolutionNotes: r.resolutionNotes,
        reviewedAt: r.reviewedAt,
        createdAt: r.createdAt,
        reporterMatrimonyId: reporter?.matrimonyId ?? 'MEMBER',
        reportedUserId: String(r.reportedUserId),
        reportedMatrimonyId: reported?.matrimonyId ?? 'UNKNOWN',
        reportedFullName: reported?.fullName ?? 'Member',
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

export async function resolveAdminReport(
  adminId: string,
  reportId: string,
  status: 'REVIEWED' | 'DISMISSED' | 'ACTION_TAKEN',
  resolutionNotes: string,
  meta?: RequestMetadata,
) {
  const report = await ProfileReport.findById(reportId);
  if (!report) throw new AppError('Report not found', 404);

  const prevStatus = report.status;
  report.status = status;
  report.resolutionNotes = resolutionNotes;
  report.reviewedBy = new Types.ObjectId(adminId);
  report.reviewedAt = new Date();
  await report.save();

  await recordAdminLog({
    adminId,
    action: `REPORT_${status}`,
    targetType: 'REPORT',
    targetId: String(report._id),
    previousState: { status: prevStatus },
    newState: { status },
    reason: resolutionNotes,
    meta,
  });

  return report;
}

export async function listAdminAuditLogs(page = 1, limit = 20, action?: string) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const filter = action ? { action: new RegExp(escapeRegex(action), 'i') } : {};
  const [logs, total] = await Promise.all([
    AdminLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).lean(),
    AdminLog.countDocuments(filter),
  ]);

  return {
    items: logs.map((l) => ({
      id: String(l._id),
      adminId: String(l.adminId),
      action: l.action,
      targetType: l.targetType,
      targetId: l.targetId,
      previousState: l.previousState,
      newState: l.newState,
      reason: l.reason,
      ipAddress: l.ipAddress,
      createdAt: l.createdAt,
    })),
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

// --- SUPER_ADMIN ONLY: Administrator Management ---
export async function listAdministrators() {
  const admins = await User.find({
    role: { $in: ['ADMIN', 'SUPER_ADMIN'] },
    isDeleted: false,
  })
    .sort({ createdAt: -1 })
    .lean();

  return admins.map((a) => ({
    id: String(a._id),
    matrimonyId: a.matrimonyId,
    fullName: a.fullName,
    email: a.email,
    role: a.role,
    adminPermissions: a.adminPermissions ?? [],
    isActive: a.isActive,
    createdAt: a.createdAt,
  }));
}

export async function createAdministrator(
  superAdminId: string,
  input: {
    fullName: string;
    email: string;
    mobile: string;
    password: string;
    gender: 'MALE' | 'FEMALE';
    adminPermissions?: string[];
  },
  meta?: RequestMetadata,
) {
  const existing = await User.findOne({
    $or: [{ email: input.email.toLowerCase() }, { mobile: input.mobile }],
  }).lean();
  if (existing) {
    throw new AppError('An account with this email or mobile already exists', 409);
  }

  const matrimonyId = await generateMatrimonyId();
  const passwordHash = await hashPassword(input.password);

  // Only ADMIN role can be provisioned here; SUPER_ADMIN is one-time CLI provisioned
  const admin = await User.create({
    matrimonyId,
    fullName: input.fullName,
    email: input.email.toLowerCase(),
    mobile: input.mobile,
    passwordHash,
    role: 'ADMIN',
    adminPermissions: input.adminPermissions ?? ['APPROVALS', 'VERIFICATION', 'REPORTS'],
    gender: input.gender,
    isEmailVerified: true,
    isMobileVerified: true,
    registrationCompleted: true,
    registrationStep: 8,
  });

  await recordAdminLog({
    adminId: superAdminId,
    action: 'PROVISION_ADMIN',
    targetType: 'USER',
    targetId: String(admin._id),
    newState: { role: 'ADMIN', adminPermissions: admin.adminPermissions },
    meta,
  });

  return {
    id: String(admin._id),
    matrimonyId: admin.matrimonyId,
    fullName: admin.fullName,
    role: admin.role,
    adminPermissions: admin.adminPermissions,
    isActive: admin.isActive,
  };
}

export async function updateAdministrator(
  superAdminId: string,
  targetAdminId: string,
  updates: { isActive?: boolean; adminPermissions?: string[] },
  meta?: RequestMetadata,
) {
  if (superAdminId === targetAdminId) {
    throw new AppError('Cannot modify or disable your own SUPER_ADMIN account', 400);
  }

  const target = await User.findById(targetAdminId).select('+refreshTokens');
  if (!target || target.isDeleted) throw new AppError('Administrator not found', 404);
  if (target.role !== 'ADMIN') {
    throw new AppError('Target account is not an ADMIN', 400);
  }

  const prevState = {
    isActive: target.isActive,
    adminPermissions: target.adminPermissions,
  };

  if (updates.isActive !== undefined) {
    target.isActive = updates.isActive;
    if (!updates.isActive) {
      const now = new Date();
      target.refreshTokens = (target.refreshTokens ?? []).map((t) =>
        t.revokedAt ? t : { ...t, revokedAt: now },
      );
    }
  }
  if (updates.adminPermissions !== undefined) {
    target.adminPermissions = updates.adminPermissions;
  }
  await target.save();

  await recordAdminLog({
    adminId: superAdminId,
    action: 'UPDATE_ADMIN',
    targetType: 'USER',
    targetId: String(target._id),
    previousState: prevState,
    newState: {
      isActive: target.isActive,
      adminPermissions: target.adminPermissions,
    },
    meta,
  });

  return {
    id: String(target._id),
    matrimonyId: target.matrimonyId,
    fullName: target.fullName,
    role: target.role,
    adminPermissions: target.adminPermissions,
    isActive: target.isActive,
  };
}
