import { apiClient } from './apiClient';

/** @param {object} filters – search query parameters */
export const searchProfiles  = (filters) => apiClient.get(`/api/search?${new URLSearchParams(filters)}`);
export const getMatches      = ()         => apiClient.get('/api/matches');
