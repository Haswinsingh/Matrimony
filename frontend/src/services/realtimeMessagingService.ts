import { io, type Socket } from 'socket.io-client';
import { auth } from '@/lib/firebase';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:4000' : '');

let socket: Socket | null = null;

export function connectRealtimeMessaging(): Socket {
  if (!auth?.currentUser) throw new Error('Sign in before connecting to messaging.');
  if (!apiBaseUrl) throw new Error('VITE_API_BASE_URL must be configured for production messaging.');
  if (socket) {
    if (!socket.connected) socket.connect();
    return socket;
  }

  socket = io(apiBaseUrl, {
    autoConnect: false,
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 10_000,
    auth: (callback) => {
      const currentUser = auth?.currentUser;
      if (!currentUser) {
        callback({ token: '' });
        return;
      }
      currentUser.getIdToken().then(
        token => callback({ token }),
        () => callback({ token: '' })
      );
    },
  });
  socket.connect();
  return socket;
}

export function joinRealtimeConversation(conversationId: string): Promise<void> {
  const activeSocket = connectRealtimeMessaging();
  return new Promise((resolve, reject) => {
    activeSocket.emit('conversation:join', { conversationId }, (response: { ok: boolean; error?: string }) => {
      if (response?.ok) resolve();
      else reject(new Error(response?.error || 'Unable to join conversation.'));
    });
  });
}

export function markRealtimeMessageDelivered(messageId: string): void {
  socket?.emit('message:delivered', { messageId });
}

export function markRealtimeMessageRead(messageId: string): void {
  socket?.emit('message:read', { messageId });
}

export function disconnectRealtimeMessaging(): void {
  socket?.disconnect();
  socket = null;
}

export function getRealtimeMessagingSocket(): Socket | null {
  return socket;
}
