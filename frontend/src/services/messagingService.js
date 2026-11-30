import { apiClient } from './apiClient';
export {
  connectRealtimeMessaging,
  disconnectRealtimeMessaging,
  getRealtimeMessagingSocket,
  joinRealtimeConversation,
  markRealtimeMessageDelivered,
  markRealtimeMessageRead,
} from './realtimeMessagingService';

export const getConversations     = ()                    => apiClient.get('/api/conversations');
export const getMessages          = (convId, params = {}) => apiClient.get(`/api/conversations/${convId}/messages?${new URLSearchParams(params)}`);
export const sendMessage          = (convId, body)        => apiClient.post(`/api/conversations/${convId}/messages`, body);
export const markMessageRead      = (msgId)               => apiClient.patch(`/api/messages/${msgId}/read`, {});
export const sendContactRequest   = (data)                => apiClient.post('/api/contact-requests', data);
export const respondContactRequest= (id, data)            => apiClient.patch(`/api/contact-requests/${id}`, data);
