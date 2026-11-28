import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Globe, LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { useI18n } from '@/i18n/I18nContext';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { SampleDataBanner } from '@/components/ui/StateBlocks';

export interface SidebarNavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

interface DashboardShellProps {
  title: string;
  subtitle: string;
  items: SidebarNavItem[];
  bannerMessage?: string;
  accent?: 'member' | 'admin';
  headerAction?: React.ReactNode;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  title,
  subtitle,
  items,
  bannerMessage,
  accent = 'member',
  headerAction,
}) => {
  const { t, toggleLang } = useI18n();
  const { darkMode, toggleDarkMode } = useTheme();
  const { logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex bg-warm-cream/40 dark:bg-stone-950">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900">
        <div
          className={`p-5 border-b border-stone-200 dark:border-stone-800 ${
            accent === 'admin' ? 'bg-maroon-900 text-white' : 'bg-maroon-700 text-white'
          }`}
        >
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gold-400 text-maroon-900 font-serif font-bold flex items-center justify-center">
              தி
            </div>
            <div>
              <p className="font-serif text-sm font-bold text-gold-200">{title}</p>
              <p className="text-[11px] text-stone-200/90">{subtitle}</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-maroon-700 text-white shadow-sm'
                    : 'text-charcoal-muted dark:text-stone-300 hover:bg-warm-cream dark:hover:bg-stone-800'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-stone-200 dark:border-stone-800 space-y-1.5">
          <button
            type="button"
            onClick={toggleLang}
            className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-charcoal-muted dark:text-stone-300 hover:bg-warm-cream dark:hover:bg-stone-800"
          >
            <Globe className="h-4 w-4 text-maroon-700 dark:text-gold-400" />
            {t.nav.switchLang}
          </button>
          <button
            type="button"
            onClick={toggleDarkMode}
            className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-charcoal-muted dark:text-stone-300 hover:bg-warm-cream dark:hover:bg-stone-800"
          >
            {darkMode ? <Sun className="h-4 w-4 text-gold-400" /> : <Moon className="h-4 w-4" />}
            {darkMode ? t.common.lightMode : t.common.darkMode}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
          >
            <LogOut className="h-4 w-4" />
            {t.nav.logout}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop utility bar */}
        {headerAction && (
          <div className="hidden lg:flex items-center justify-end border-b border-stone-200 dark:border-stone-800 bg-white/80 dark:bg-stone-900/80 px-8 py-2.5">
            {headerAction}
          </div>
        )}

        {/* Mobile topbar */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-4 py-3">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            className="rounded-lg border border-stone-200 dark:border-stone-700 p-2"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-serif font-bold text-maroon-700 dark:text-gold-300 text-sm">
            {title}
          </span>
          <div className="flex items-center gap-2">
            {headerAction}
            <button
              type="button"
              onClick={toggleLang}
              className="rounded-lg border border-stone-200 dark:border-stone-700 px-2.5 py-1 text-xs font-semibold"
            >
              {t.nav.switchLang}
            </button>
          </div>
        </header>

        {/* Mobile sidebar drawer */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
            <div className="relative w-72 max-w-full bg-white dark:bg-stone-900 h-full p-4 flex flex-col justify-between overflow-y-auto">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-800">
                  <span className="font-serif font-bold text-maroon-700 dark:text-gold-300">
                    {title}
                  </span>
                  <button type="button" onClick={() => setSidebarOpen(false)} className="p-1">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <nav className="mt-3 space-y-1">
                  {items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                          isActive
                            ? 'bg-maroon-700 text-white'
                            : 'text-charcoal-muted dark:text-stone-300'
                        }`
                      }
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
                </nav>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-red-700"
              >
                <LogOut className="h-4 w-4" />
                {t.nav.logout}
              </button>
            </div>
          </div>
        )}

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {bannerMessage && <SampleDataBanner message={bannerMessage} />}
          <Outlet />
        </main>
      </div>
    </div>
  );
};
