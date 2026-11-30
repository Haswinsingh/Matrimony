import { apiClient } from './apiClient';

export const getMyProfile  = ()           => apiClient.get('/api/profiles/me');
export const getProfile    = (id)         => apiClient.get(`/api/profiles/${id}`);
export const createProfile = (data)       => apiClient.post('/api/profiles', data);
export const updateProfile = (id, data)   => apiClient.patch(`/api/profiles/${id}`, data);
