import { apiClient } from './apiClient';

/** Fetches the authenticated user's MongoDB record. */
export const getMe = () => apiClient.get('/api/auth/me');

/** Syncs a newly registered Firebase user into MongoDB. */
export const syncUser = (payload) => apiClient.post('/api/auth/sync-user', payload);
