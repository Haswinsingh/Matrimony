import { onCall } from 'firebase-functions/v2/https';
import { requireActiveAdmin } from '../utils/errors';
import {
  adminUpdateMemberProfileHandler,
  approveProfileHandler,
  getAdminDashboardStatsHandler,
  getAdminMembersHandler,
  getAdminProfileDetailsHandler,
  getAuditLogsHandler,
  getComplaintsHandler,
  getPendingApprovalsHandler,
  moderateMemberAccountHandler,
  rejectProfileHandler,
  updateComplaintStatusHandler,
  updatePlatformSettingsHandler,
} from './adminService';

export const getAdminDashboardStats = onCall(async (request) => {
  await requireActiveAdmin(request);
  return getAdminDashboardStatsHandler();
});

export const getPendingApprovals = onCall(async (request) => {
  await requireActiveAdmin(request);
  return getPendingApprovalsHandler(request.data);
});

export const getAdminProfileDetails = onCall(async (request) => {
  const { uid } = await requireActiveAdmin(request);
  return getAdminProfileDetailsHandler(uid, request.data);
});

export const approveProfile = onCall(async (request) => {
  const { uid, admin } = await requireActiveAdmin(request);
  return approveProfileHandler(uid, admin, request.data);
});

export const rejectProfile = onCall(async (request) => {
  const { uid, admin } = await requireActiveAdmin(request);
  return rejectProfileHandler(uid, admin, request.data);
});

export const getAdminMembers = onCall(async (request) => {
  await requireActiveAdmin(request);
  return getAdminMembersHandler(request.data);
});

export const adminUpdateMemberProfile = onCall(async (request) => {
  const { uid } = await requireActiveAdmin(request);
  return adminUpdateMemberProfileHandler(uid, request.data);
});

export const moderateMemberAccount = onCall(async (request) => {
  const { uid, admin } = await requireActiveAdmin(request);
  return moderateMemberAccountHandler(uid, admin, request.data);
});

export const getComplaints = onCall(async (request) => {
  await requireActiveAdmin(request);
  return getComplaintsHandler();
});

export const updateComplaintStatus = onCall(async (request) => {
  const { uid, admin } = await requireActiveAdmin(request);
  return updateComplaintStatusHandler(uid, admin, request.data);
});

export const getAuditLogs = onCall(async (request) => {
  await requireActiveAdmin(request);
  return getAuditLogsHandler();
});

export const updatePlatformSettings = onCall(async (request) => {
  const { uid } = await requireActiveAdmin(request);
  return updatePlatformSettingsHandler(uid, request.data);
});
