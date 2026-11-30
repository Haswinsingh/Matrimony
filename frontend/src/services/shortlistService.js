import { apiClient } from './apiClient';

export const getShortlist         = ()       => apiClient.get('/api/shortlists');
export const addToShortlist       = (uid)    => apiClient.post('/api/shortlists', { targetUid: uid });
export const removeFromShortlist  = (id)     => apiClient.delete(`/api/shortlists/${id}`);
