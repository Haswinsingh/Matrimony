import { apiClient } from './apiClient';

export const createMatrimonyOrder = ()         => apiClient.post('/api/payments/matrimony/create-order', {});
export const verifyMatrimonyPayment = (data)   => apiClient.post('/api/payments/matrimony/verify', data);
export const createEventOrder       = (data)   => apiClient.post('/api/payments/events/create-order', data);
export const verifyEventPayment     = (data)   => apiClient.post('/api/payments/events/verify', data);
