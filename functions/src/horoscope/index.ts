import { onCall } from 'firebase-functions/v2/https';
import { requireActiveAdmin, requireAuth } from '../utils/errors';
import {
  calculateHoroscopeCompatibilityHandler,
  getHoroscopeCompatibilityHandler,
  getHoroscopeRulesStatusHandler,
  getMyHoroscopeDetailsHandler,
  updateHoroscopeRulesHandler,
  updateMyHoroscopeDetailsHandler,
} from './horoscopeService';

export const calculateHoroscopeCompatibility = onCall(async (request) => {
  const uid = requireAuth(request);
  return calculateHoroscopeCompatibilityHandler(uid, request.data);
});

export const getHoroscopeCompatibility = onCall(async (request) => {
  const uid = requireAuth(request);
  return getHoroscopeCompatibilityHandler(uid, request.data);
});

export const getHoroscopeRulesStatus = onCall(async (request) => {
  const uid = requireAuth(request);
  return getHoroscopeRulesStatusHandler(uid, request.auth?.token?.role, request.data);
});

export const updateHoroscopeRules = onCall(async (request) => {
  const { uid, admin } = await requireActiveAdmin(request);
  return updateHoroscopeRulesHandler(uid, admin, request.data);
});

export const getMyHoroscopeDetails = onCall(async (request) => {
  const uid = requireAuth(request);
  return getMyHoroscopeDetailsHandler(uid);
});

export const updateMyHoroscopeDetails = onCall(async (request) => {
  const uid = requireAuth(request);
  return updateMyHoroscopeDetailsHandler(uid, request.data);
});
