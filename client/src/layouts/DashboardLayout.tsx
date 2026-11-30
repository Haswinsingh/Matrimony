import {
  Ban,
  Bell,
  Bookmark,
  Camera,
  CreditCard,
  Crown,
  Heart,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export function DashboardLayout() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { to: '/dashboard', label: t('dash.nav.overview'), icon: LayoutDashboard, end: true },
    { to: '/dashboard/search', label: t('discovery.searchNav'), icon: Search },
    { to: '/dashboard/matches', label: t('discovery.matchesNav'), icon: Sparkles },
    { to: '/dashboard/profile', label: t('dash.nav.profile'), icon: User },
    { to: '/dashboard/preferences', label: t('dash.nav.preferences'), icon: SlidersHorizontal },
    { to: '/dashboard/horoscope', label: t('dash.nav.horoscope'), icon: Sparkles },
    { to: '/dashboard/photos', label: t('dash.nav.photos'), icon: Camera },
    { to: '/dashboard/shortlists', label: t('dash.nav.shortlists'), icon: Bookmark },
    { to: '/dashboard/interests', label: t('dash.nav.interests'), icon: Heart },
    { to: '/dashboard/blocks', label: t('discovery.blocksNav'), icon: Ban },
    { to: '/dashboard/membership', label: t('payments.membershipNav'), icon: Crown },
    { to: '/dashboard/payments', label: t('payments.paymentsNav'), icon: CreditCard },
    { to: '/dashboard/notifications', label: t('dash.nav.notifications'), icon: Bell },
    { to: '/dashboard/privacy', label: t('dash.nav.privacy'), icon: Lock },
    { to: '/dashboard/settings', label: t('dash.nav.settings'), icon: Settings },
  ];

  const renderLinks = (onClickItem?: () => void) => (
    <nav className="space-y-1" aria-label="Dashboard navigation">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onClickItem}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#6B1D2F] text-white shadow-sm'
                  : 'text-[#221F1F]/80 hover:bg-[#FAF6F0] hover:text-[#6B1D2F]'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
      <button
        type="button"
        onClick={() => void logout()}
        className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
      >
        <LogOut className="w-4 h-4 shrink-0" />
        <span>{t('dash.nav.logout')}</span>
      </button>
    </nav>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Mobile Dashboard Header */}
      <div className="lg:hidden flex items-center justify-between bg-white rounded-xl border border-[#D4AF37]/30 p-4 mb-5 shadow-sm">
        <div>
          <p className="text-xs font-semibold text-[#6B1D2F]">{user?.matrimonyId}</p>
          <p className="text-sm font-serif font-bold text-[#221F1F]">{user?.fullName}</p>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen((p) => !p)}
          aria-label="Toggle dashboard menu"
          className="p-2 rounded-lg border border-[#D4AF37]/40 text-[#6B1D2F] cursor-pointer"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {sidebarOpen && (
        <div className="lg:hidden bg-white rounded-2xl border border-[#D4AF37]/30 p-4 mb-6 shadow-sm">
          {renderLinks(() => setSidebarOpen(false))}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <aside className="hidden lg:block lg:col-span-3 bg-white rounded-2xl border border-[#D4AF37]/30 p-4 shadow-sm sticky top-24 space-y-4">
          <div className="p-3.5 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/30">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6B1D2F]">
              {user?.matrimonyId}
            </p>
            <p className="font-serif font-bold text-[#221F1F] truncate">{user?.fullName}</p>
          </div>
          {renderLinks()}
        </aside>

        <section className="lg:col-span-9 min-w-0">
          <Outlet />
        </section>
      </div>
    </div>
  );
}
