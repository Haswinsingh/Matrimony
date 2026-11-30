import { Menu, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../ui/Button';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { NotificationBell } from '../notifications/NotificationBell';
import { MobileNavigation } from './MobileNavigation';

export function Navbar() {
  const { t } = useTranslation();
  const { isAuthenticated, user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { to: '/', label: t('nav.home') },
    { to: '/about', label: t('nav.about') },
    { to: '/how-it-works', label: t('nav.howItWorks') },
    { to: '/plans', label: t('nav.plans') },
    { to: '/contact', label: t('nav.contact') },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#6B1D2F] text-white border-b border-[#D4AF37]/40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 shrink-0">
          <ShieldCheck className="w-6 h-6 text-[#D4AF37]" />
          <span className="font-serif text-lg sm:text-xl font-bold tracking-wide">
            {t('brand')}
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-6" aria-label="Main navigation">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  isActive ? 'text-[#D4AF37]' : 'text-white/90 hover:text-[#D4AF37]'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-3">
          <LanguageSwitcher />
          <NotificationBell />
          {isAuthenticated ? (
            <>
              <Link to="/dashboard">
                <Button variant="secondary" size="sm">
                  {t('nav.dashboard')} ({user?.matrimonyId})
                </Button>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                className="text-white hover:bg-white/10"
                onClick={() => void logout()}
              >
                {t('nav.logout')}
              </Button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium text-white hover:text-[#D4AF37]">
                {t('nav.login')}
              </Link>
              <Link to="/register">
                <Button variant="secondary" size="sm">
                  {t('nav.register')}
                </Button>
              </Link>
            </>
          )}
        </div>

        <div className="flex lg:hidden items-center gap-2">
          <LanguageSwitcher />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={t('nav.openMenu')}
            aria-expanded={mobileOpen}
            className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <Menu className="w-6 h-6" />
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
