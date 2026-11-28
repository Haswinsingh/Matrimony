import { onCall } from 'firebase-functions/v2/https';
import { requireActiveAdmin, requireAuth } from '../utils/errors';
import {
  getCurrentUserHandler,
  initializeMemberAccountHandler,
  provisionAdminHandler,
  revokeAdminAccessHandler,
  updateAccountStatusHandler,
} from './authService';

export const initializeMemberAccount = onCall(async (request) => {
  const uid = requireAuth(request);
  return initializeMemberAccountHandler(uid, request.data);
});

export const getCurrentUser = onCall(async (request) => {
  const uid = requireAuth(request);
  return getCurrentUserHandler(uid, request.auth?.token?.role);
});

export const provisionAdmin = onCall(async (request) => {
  const { uid, admin } = await requireActiveAdmin(request);
  return provisionAdminHandler(uid, admin, request.data);
});

export const revokeAdminAccess = onCall(async (request) => {
  const { uid, admin } = await requireActiveAdmin(request);
  return revokeAdminAccessHandler(uid, admin, request.data);
});

export const updateAccountStatus = onCall(async (request) => {
  const { uid, admin } = await requireActiveAdmin(request);
  return updateAccountStatusHandler(uid, admin, request.data);
});
