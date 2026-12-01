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
  PanelLeftClose,
  PanelLeftOpen,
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
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  const overviewPath =
    user?.gender === 'MALE'
      ? '/dashboard/male'
      : user?.gender === 'FEMALE'
        ? '/dashboard/female'
        : '/dashboard';

  const portalLabel =
    user?.gender === 'MALE'
      ? t('auth.groom')
      : user?.gender === 'FEMALE'
        ? t('auth.bride')
        : 'Member';

  const navItems = [
    { to: overviewPath, label: t('dash.nav.overview'), icon: LayoutDashboard, end: true },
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

  const mobileBottomItems = [
    { to: overviewPath, label: t('dash.nav.overview'), icon: LayoutDashboard, end: true },
    { to: '/dashboard/search', label: t('discovery.searchNav'), icon: Search },
    { to: '/dashboard/matches', label: t('discovery.matchesNav'), icon: Sparkles },
    { to: '/dashboard/shortlists', label: t('dash.nav.shortlists'), icon: Bookmark },
    { to: '/dashboard/profile', label: t('dash.nav.profile'), icon: User },
  ];

  const renderLinks = (onClickItem?: () => void, collapsed = false) => (
    <nav className="space-y-1" aria-label="Dashboard navigation">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            title={collapsed ? item.label : undefined}
            onClick={onClickItem}
            className={({ isActive }) =>
              `flex items-center ${collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'} py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-[#8B2452] to-[#A83C70] text-white shadow-sm'
                  : 'text-[#28232A]/80 hover:bg-white/80 hover:text-[#8B2452]'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </NavLink>
        );
      })}
      <button
        type="button"
        title={collapsed ? t('dash.nav.logout') : undefined}
        onClick={() => void logout()}
        className={`w-full flex items-center ${
          collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
        } py-2.5 rounded-xl text-sm font-medium text-red-700 hover:bg-red-50/80 transition-colors cursor-pointer`}
      >
        <LogOut className="w-4 h-4 shrink-0" />
        {!collapsed && <span>{t('dash.nav.logout')}</span>}
      </button>
    </nav>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-8">
      {/* Mobile Dashboard Header */}
      <div className="lg:hidden flex items-center justify-between glass-panel rounded-2xl p-4 mb-5">
        <div>
          <p className="text-xs font-semibold text-[#8B2452]">
            {user?.matrimonyId} • {portalLabel}
          </p>
          <p className="text-sm font-serif font-bold text-[#28232A]">{user?.fullName}</p>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen((p) => !p)}
          aria-label="Toggle dashboard menu"
          className="p-2 rounded-xl glass-subtle text-[#8B2452] cursor-pointer"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {sidebarOpen && (
        <div className="lg:hidden glass-panel rounded-[24px] p-4 mb-6">
          {renderLinks(() => setSidebarOpen(false), false)}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <aside
          className={`hidden lg:block ${
            desktopCollapsed ? 'lg:col-span-1' : 'lg:col-span-3'
          } glass-panel rounded-[26px] p-3.5 sticky top-24 space-y-4 transition-all`}
        >
          <div className="flex items-center justify-between gap-2">
            {!desktopCollapsed && (
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8B2452] px-1">
                {portalLabel}
              </span>
            )}
            <button
              type="button"
              onClick={() => setDesktopCollapsed((c) => !c)}
              aria-label={desktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="ml-auto p-1.5 rounded-xl glass-subtle text-[#8B2452] hover:bg-white/90 cursor-pointer"
            >
              {desktopCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {!desktopCollapsed && (
            <div className="p-4 rounded-2xl glass-brand text-white space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#F4D078]">
                {user?.matrimonyId}
              </p>
              <p className="font-serif text-lg font-bold truncate">{user?.fullName}</p>
              <p className="text-[11px] text-white/80">
                {user?.registrationCompleted
                  ? 'Profile Active'
                  : `Step ${user?.registrationStep ?? 1} of 8`}
              </p>
            </div>
          )}

          {renderLinks(undefined, desktopCollapsed)}
        </aside>

        <section
          className={`${
            desktopCollapsed ? 'lg:col-span-11' : 'lg:col-span-9'
          } min-w-0 transition-all`}
        >
          <Outlet />
        </section>
      </div>

      {/* Mobile Bottom Quick Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-3 inset-x-3 z-30 glass-panel rounded-2xl px-2 py-1.5 grid grid-cols-5 gap-1"
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[10px] font-semibold transition-colors ${
                  isActive ? 'bg-[#8B2452] text-white' : 'text-[#77717D] hover:text-[#8B2452]'
                }`
              }
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-full">{item.label.split(' ')[0]}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
