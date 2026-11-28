import { onCall } from 'firebase-functions/v2/https';
import { requireAuth } from '../utils/errors';
import {
  getFilterOptionsHandler,
  getProfileForMemberHandler,
  getRecommendedProfilesHandler,
  getShortlistedProfilesHandler,
  recordProfileInterestHandler,
  searchProfilesHandler,
  toggleShortlistHandler,
} from './searchService';

export const searchProfiles = onCall(async (request) => {
  const uid = requireAuth(request);
  return searchProfilesHandler(uid, request.data);
});

export const getProfileForMember = onCall(async (request) => {
  const uid = requireAuth(request);
  return getProfileForMemberHandler(uid, request.data);
});

export const getRecommendedProfiles = onCall(async (request) => {
  const uid = requireAuth(request);
  return getRecommendedProfilesHandler(uid, request.data);
});

export const getFilterOptions = onCall(async (request) => {
  requireAuth(request);
  return getFilterOptionsHandler();
});

export const recordProfileInterest = onCall(async (request) => {
  const uid = requireAuth(request);
  return recordProfileInterestHandler(uid, request.data);
});

export const toggleShortlist = onCall(async (request) => {
  const uid = requireAuth(request);
  return toggleShortlistHandler(uid, request.data);
});

export const getShortlistedProfiles = onCall(async (request) => {
  const uid = requireAuth(request);
  return getShortlistedProfilesHandler(uid);
});
