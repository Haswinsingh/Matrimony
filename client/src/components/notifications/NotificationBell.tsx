import { Bell } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import { NotificationDropdown, type NotificationItem } from './NotificationDropdown';

export function NotificationBell() {
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!isAuthenticated) return;
    api
      .get('/notifications/unread-count')
      .then((res) => setUnreadCount(res.data.data?.unreadCount ?? 0))
      .catch(() => {});
  }, [isAuthenticated]);

  const toggleOpen = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      try {
        const res = await api.get('/notifications', { params: { limit: 5 } });
        setItems(res.data.data ?? []);
        setUnreadCount(res.data.meta?.unreadCount ?? unreadCount);
      } catch {
        // Ignore transient dropdown fetch errors
      }
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, isRead: true } : i)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // Ignore
    }
  };

  if (!isAuthenticated) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => void toggleOpen()}
        aria-label="Notifications"
        className="relative p-2 rounded-xl glass-subtle text-[#8B2452] hover:bg-white/85 transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 px-1.5 py-0.2 rounded-full bg-[#8B2452] text-white text-[10px] font-bold shadow-xs">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <NotificationDropdown
          items={items}
          onMarkRead={(id) => void handleMarkRead(id)}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
