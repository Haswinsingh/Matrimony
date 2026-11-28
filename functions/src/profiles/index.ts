import { onCall } from 'firebase-functions/v2/https';
import { requireAuth } from '../utils/errors';
import {
  deleteRegistrationDraftHandler,
  getHoroscopeAccessUrlHandler,
  getMyProfileHandler,
  getProfileStatusHandler,
  getRegistrationDraftHandler,
  saveRegistrationDraftHandler,
  submitRegistrationHandler,
  updateMyProfileHandler,
} from './profileService';

export const saveRegistrationDraft = onCall(async (request) => {
  const uid = requireAuth(request);
  return saveRegistrationDraftHandler(uid, request.data);
});

export const getRegistrationDraft = onCall(async (request) => {
  const uid = requireAuth(request);
  return getRegistrationDraftHandler(uid);
});

export const deleteRegistrationDraft = onCall(async (request) => {
  const uid = requireAuth(request);
  return deleteRegistrationDraftHandler(uid);
});

export const submitRegistration = onCall(async (request) => {
  const uid = requireAuth(request);
  return submitRegistrationHandler(uid, request.data);
});

export const getMyProfile = onCall(async (request) => {
  const uid = requireAuth(request);
  return getMyProfileHandler(uid);
});

export const updateMyProfile = onCall(async (request) => {
  const uid = requireAuth(request);
  return updateMyProfileHandler(uid, request.data);
});

export const getProfileStatus = onCall(async (request) => {
  const uid = requireAuth(request);
  return getProfileStatusHandler(uid);
});

export const getHoroscopeAccessUrl = onCall(async (request) => {
  const uid = requireAuth(request);
  return getHoroscopeAccessUrlHandler(uid, request.auth?.token?.role, request.data);
});
