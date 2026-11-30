import { apiClient } from './apiClient';

export const getEvents          = (params = {}) => apiClient.get(`/api/events?${new URLSearchParams(params)}`);
export const getEvent           = (id)          => apiClient.get(`/api/events/${id}`);
export const registerForEvent   = (id, data)    => apiClient.post(`/api/events/${id}/register`, data);
