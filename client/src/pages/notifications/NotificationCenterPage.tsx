import { Check, CheckCheck, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { NotificationItem } from '../../components/notifications/NotificationDropdown';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassPanel } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { api } from '../../services/api';

export function NotificationCenterPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadNotifications = async (onlyUnread = unreadOnly) => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/notifications', {
        params: onlyUnread ? { unreadOnly: 'true' } : {},
      });
      setItems(res.data.data ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNotifications(unreadOnly);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unreadOnly]);

  const handleMarkRead = async (id: string) => {
    await api.patch(`/notifications/${id}/read`);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const handleMarkAllRead = async () => {
    await api.patch('/notifications/read-all');
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/notifications/${id}`);
    setItems((prev) => prev.filter((n) => n.id !== id));
  };

  if (loading) return <LoadingSkeleton count={3} />;
  if (error) return <ErrorState onRetry={() => void loadNotifications()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
          {t('dash.nav.notifications')}
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={unreadOnly ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setUnreadOnly((p) => !p)}
          >
            {t('notif.unreadOnly')}
          </Button>
          <Button variant="outline" size="sm" onClick={() => void handleMarkAllRead()}>
            <CheckCheck className="w-4 h-4" />
            <span>{t('notif.markAllRead')}</span>
          </Button>
          <Link to="/dashboard/notification-preferences">
            <Button variant="ghost" size="sm">
              {t('notif.preferencesNav')}
            </Button>
          </Link>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title={t('dash.nav.notifications')}
          description={t('dash.emptySections.notificationsDesc')}
        />
      ) : (
        <GlassPanel className="divide-y divide-white/60 overflow-hidden">
          {items.map((n) => (
            <div
              key={n.id}
              className={`p-4 sm:p-5 flex items-start justify-between gap-4 transition-colors ${
                n.isRead ? 'bg-transparent' : 'bg-[#8B2452]/5'
              }`}
            >
              <div className="space-y-1 text-sm">
                <p className="font-semibold text-[#8B2452]">{n.title}</p>
                <p className="text-[#25212A]/85">{n.message}</p>
                <p className="text-xs text-[#77717D]">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => void handleMarkRead(n.id)}
                    aria-label={t('notif.markRead')}
                    className="p-2 rounded-xl hover:bg-[#8B2452]/10 text-[#8B2452] cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDelete(n.id)}
                  aria-label="Delete notification"
                  className="p-2 rounded-xl hover:bg-red-50 text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </GlassPanel>
      )}
    </div>
  );
}
