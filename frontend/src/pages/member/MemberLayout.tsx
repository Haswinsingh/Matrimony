import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import {
  Bell,
  Compass,
  Heart,
  LayoutDashboard,
  MessageSquareHeart,
  Search,
  Settings,
  Sparkles,
  Stars,
  User,
  UserCheck,
  UserPen,
} from 'lucide-react';
import type { NotificationDocument } from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { DashboardShell, type SidebarNavItem } from '@/components/layout/DashboardShell';
import { useI18n } from '@/i18n/I18nContext';
import { useAuth } from '@/context/AuthContext';

export const MemberLayout: React.FC = () => {
  const { lang, t } = useI18n();
  const { isFirebaseConfigured, user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifs, setRecentNotifs] = useState<NotificationDocument[]>([]);
  const [bellOpen, setBellOpen] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured || !user || !functions) return;
    (async () => {
      try {
        const fn = httpsCallable<
          unknown,
          { items: NotificationDocument[]; unreadCount: number }
        >(functions, 'getNotifications');
        const res = await fn({ limit: 5, offset: 0 });
        setRecentNotifs(res.data.items);
        setUnreadCount(res.data.unreadCount);
      } catch {
        // Non-blocking header poll
      }
    })();
  }, [isFirebaseConfigured, user]);

  const items: SidebarNavItem[] = [
    { to: '/member', label: t.member.dashboardTitle, icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { to: '/member/profile', label: t.member.myProfile, icon: <User className="h-4 w-4" /> },
    { to: '/member/edit-profile', label: t.member.editProfile, icon: <UserPen className="h-4 w-4" /> },
    { to: '/member/brides', label: t.member.brideSearch, icon: <Search className="h-4 w-4" /> },
    { to: '/member/grooms', label: t.member.groomSearch, icon: <UserCheck className="h-4 w-4" /> },
    { to: '/member/matches', label: t.member.recommendedMatches, icon: <Sparkles className="h-4 w-4" /> },
    { to: '/member/horoscope', label: t.member.horoscopeDetails, icon: <Stars className="h-4 w-4" /> },
    { to: '/member/horoscope-match', label: t.member.horoscopeMatching, icon: <Compass className="h-4 w-4" /> },
    { to: '/member/shortlisted', label: t.member.shortlisted, icon: <Heart className="h-4 w-4" /> },
    { to: '/member/requests', label: t.member.contactRequests, icon: <MessageSquareHeart className="h-4 w-4" /> },
    { to: '/member/notifications', label: t.member.notifications, icon: <Bell className="h-4 w-4" /> },
    { to: '/member/settings', label: t.member.accountSettings, icon: <Settings className="h-4 w-4" /> },
  ];

  const bellMenu = (
    <div className="relative">
      <button
        type="button"
        onClick={() => setBellOpen((v) => !v)}
        aria-label="Notifications"
        className="relative rounded-xl border border-stone-200 dark:border-stone-700 p-2 text-charcoal dark:text-stone-200 hover:bg-warm-cream dark:hover:bg-stone-800"
      >
        <Bell className="h-4 w-4 text-maroon-700 dark:text-gold-400" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 rounded-full bg-maroon-700 text-white text-[10px] font-bold px-1.5 py-0.2">
            {unreadCount}
          </span>
        )}
      </button>

      {bellOpen && (
        <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-card p-3 space-y-2 z-50">
          <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-2">
            <span className="text-xs font-bold text-maroon-700 dark:text-gold-300">
              {t.member.notifications} ({unreadCount})
            </span>
            <Link
              to="/member/notifications"
              onClick={() => setBellOpen(false)}
              className="text-xs text-maroon-700 dark:text-gold-400 hover:underline"
            >
              View all →
            </Link>
          </div>
          {recentNotifs.length === 0 ? (
            <p className="text-xs text-charcoal-light py-3 text-center">No notifications yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {recentNotifs.map((n) => (
                <Link
                  key={n.notificationId}
                  to={n.link || '/member/notifications'}
                  onClick={() => setBellOpen(false)}
                  className={`block rounded-xl p-2 text-xs transition ${
                    n.read ? 'hover:bg-stone-50 dark:hover:bg-stone-800' : 'bg-maroon-50/70 dark:bg-maroon-900/30 font-medium'
                  }`}
                >
                  <p className="truncate">{lang === 'ta' ? n.titleTa : n.titleEn}</p>
                  <p className="text-[11px] text-charcoal-light line-clamp-2">
                    {lang === 'ta' ? n.bodyTa : n.bodyEn}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <DashboardShell
      title={t.brand.name}
      subtitle="Member Workspace"
      items={items}
      accent="member"
      headerAction={bellMenu}
      bannerMessage={
        !isFirebaseConfigured
          ? 'Visual Preview Mode: Configure Firebase (.env.local) for live contact requests, privacy controls, and notifications.'
          : undefined
      }
    />
  );
};
