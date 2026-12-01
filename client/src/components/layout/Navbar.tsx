import { Bookmark, Menu, Search, Shield, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { NotificationBell } from '../notifications/NotificationBell';
import { Button } from '../ui/Button';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { MobileNavigation } from './MobileNavigation';

export function Navbar() {
  const { t } = useTranslation();
  const { isAuthenticated, user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
  const memberDashboardPath =
    user?.gender === 'MALE'
      ? '/dashboard/male'
      : user?.gender === 'FEMALE'
        ? '/dashboard/female'
        : '/dashboard';

  const navLinks = [
    { to: '/', label: t('nav.home') },
    ...(isAuthenticated ? [{ to: '/dashboard/search', label: t('discovery.searchNav') }] : []),
    { to: '/about', label: t('nav.about') },
    { to: '/how-it-works', label: t('nav.howItWorks') },
    { to: '/plans', label: t('nav.plans') },
    { to: '/contact', label: t('nav.contact') },
  ];

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3">
      <div className="max-w-7xl mx-auto glass-panel rounded-2xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#8B2452] to-[#A83C70] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <ShieldCheck className="w-5 h-5 text-[#F4D078]" />
          </div>
          <span className="font-serif text-lg sm:text-xl font-bold tracking-tight text-[#8B2452]">
            {t('brand')}
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#8B2452]/10 text-[#8B2452] font-semibold'
                    : 'text-[#28232A]/80 hover:text-[#8B2452] hover:bg-white/60'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-2">
          <LanguageSwitcher />
          <NotificationBell />
          {isAuthenticated ? (
            <>
              <Link
                to="/dashboard/search"
                aria-label={t('discovery.searchNav')}
                className="p-2 rounded-xl glass-subtle text-[#8B2452] hover:bg-white/85 transition-colors"
                title={t('discovery.searchNav')}
              >
                <Search className="w-4 h-4" />
              </Link>
              <Link
                to="/dashboard/shortlists"
                aria-label={t('dash.nav.shortlists')}
                className="p-2 rounded-xl glass-subtle text-[#8B2452] hover:bg-white/85 transition-colors"
                title={t('dash.nav.shortlists')}
              >
                <Bookmark className="w-4 h-4" />
              </Link>
              {isAdmin && (
                <Link to="/admin">
                  <Button variant="outline" size="sm">
                    <Shield className="w-3.5 h-3.5" />
                    <span>Admin</span>
                  </Button>
                </Link>
              )}
              <Link to={memberDashboardPath}>
                <Button variant="secondary" size="sm">
                  {t('nav.dashboard')} ({user?.matrimonyId})
                </Button>
              </Link>
              <Button variant="ghost" size="sm" onClick={() => void logout()}>
                {t('nav.logout')}
              </Button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-3.5 py-2 rounded-xl text-sm font-semibold text-[#8B2452] hover:bg-white/60 transition-colors"
              >
                {t('nav.login')}
              </Link>
              <Link to="/register">
                <Button variant="primary" size="sm">
                  {t('nav.register')}
                </Button>
              </Link>
            </>
          )}
        </div>

        <div className="flex lg:hidden items-center gap-2">
          <LanguageSwitcher />
          <NotificationBell />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={t('nav.openMenu')}
            aria-expanded={mobileOpen}
            className="p-2 rounded-xl glass-subtle text-[#8B2452] hover:bg-white/80 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </div>

      <MobileNavigation
        isOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        navLinks={navLinks}
      />
    </header>
  );
}
