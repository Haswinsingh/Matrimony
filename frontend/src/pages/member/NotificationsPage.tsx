import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import type { NotificationDocument } from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateBlocks';

export const NotificationsPage: React.FC = () => {
  const { lang, t } = useI18n();
  const { isFirebaseConfigured } = useAuth();

  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [items, setItems] = useState<NotificationDocument[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    if (!isFirebaseConfigured || !functions) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const fn = httpsCallable<
        unknown,
        { items: NotificationDocument[]; unreadCount: number }
      >(functions, 'getNotifications');
      const res = await fn({ limit: 30, offset: 0 });
      setItems(res.data.items);
      setUnreadCount(res.data.unreadCount);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [isFirebaseConfigured]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (notificationId: string) => {
    if (!functions) return;
    try {
      const fn = httpsCallable(functions, 'markNotificationRead');
      await fn({ notificationId });
      setItems((prev) =>
        prev.map((n) => (n.notificationId === notificationId ? { ...n, read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    }
  };

  const handleMarkAllRead = async () => {
    if (!functions) return;
    try {
      const fn = httpsCallable(functions, 'markAllNotificationsRead');
      await fn({});
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    }
  };

  const handleDelete = async (notificationId: string) => {
    if (!functions) return;
    try {
      const fn = httpsCallable(functions, 'deleteNotification');
      await fn({ notificationId });
      setItems((prev) => prev.filter((n) => n.notificationId !== notificationId));
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {!isFirebaseConfigured && <Badge variant="gold">{t.common.sampleBadge}</Badge>}
          <h1 className="mt-1 font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
            {t.member.notifications} {unreadCount > 0 ? `(${unreadCount})` : ''}
          </h1>
        </div>
        {isFirebaseConfigured && unreadCount > 0 && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => void handleMarkAllRead()}
            leftIcon={<CheckCheck className="h-4 w-4" />}
          >
            Mark All Read
          </Button>
        )}
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}

      {loading ? (
        <LoadingState label="Loading notifications..." />
      ) : !isFirebaseConfigured ? (
        <Card className="p-4 flex items-start gap-3">
          <Bell className="h-5 w-5 text-maroon-700 mt-0.5" />
          <p className="text-xs text-charcoal-muted">
            Configure Firebase (.env.local) to receive real-time contact, payment, and approval notifications.
          </p>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState title="No notifications" description="Alerts for approvals, payments, and contact requests will appear here." />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card
              key={n.notificationId}
              className={`p-4 flex items-start justify-between gap-3 ${
                n.read ? '' : 'border-gold-400/70 bg-warm-cream/60 dark:bg-maroon-950/20'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-xl bg-maroon-50 dark:bg-maroon-900/40 text-maroon-700 dark:text-gold-300 flex items-center justify-center shrink-0">
                  <Bell className="h-4 w-4" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h2 className="font-semibold text-sm">{lang === 'ta' ? n.titleTa : n.titleEn}</h2>
                    {!n.read && <Badge variant="maroon">New</Badge>}
                  </div>
                  <p className="text-xs text-charcoal-muted dark:text-stone-400">
                    {lang === 'ta' ? n.bodyTa : n.bodyEn}
                  </p>
                  {n.link && (
                    <Link to={n.link} className="inline-block text-xs font-medium text-maroon-700 hover:underline pt-1">
                      Open →
                    </Link>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {!n.read && (
                  <Button size="sm" variant="ghost" onClick={() => void handleMarkRead(n.notificationId)}>
                    Read
                  </Button>
                )}
                <button
                  type="button"
                  aria-label="Delete notification"
                  onClick={() => void handleDelete(n.notificationId)}
                  className="rounded-lg p-1.5 text-charcoal-light hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
