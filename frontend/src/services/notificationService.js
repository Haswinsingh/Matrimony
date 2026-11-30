import { apiClient } from './apiClient';

export const getNotifications   = (params = {}) => apiClient.get(`/api/notifications?${new URLSearchParams(params)}`);
export const markNotificationRead = (id)         => apiClient.patch(`/api/notifications/${id}/read`, {});
