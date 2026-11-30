import { apiClient } from './apiClient';

export const getDashboard     = ()           => apiClient.get('/api/admin/dashboard');
export const getAdminMembers  = (p = {})     => apiClient.get(`/api/admin/members?${new URLSearchParams(p)}`);
export const getAdminEvents   = (p = {})     => apiClient.get(`/api/admin/events?${new URLSearchParams(p)}`);
export const getAdminReports  = (p = {})     => apiClient.get(`/api/admin/reports?${new URLSearchParams(p)}`);
export const getAdminPayments = (p = {})     => apiClient.get(`/api/admin/payments?${new URLSearchParams(p)}`);
