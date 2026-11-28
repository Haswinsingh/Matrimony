import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Globe, Menu, Moon, Shield, Sun, X } from 'lucide-react';
import { useI18n } from '@/i18n/I18nContext';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';

export const Navbar: React.FC = () => {
  const { t, toggleLang } = useI18n();
  const { darkMode, toggleDarkMode } = useTheme();
  const { user, role, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors ${
      isActive
        ? 'text-maroon-700 dark:text-gold-400 font-semibold'
        : 'text-charcoal-muted hover:text-maroon-700 dark:text-stone-300 dark:hover:text-gold-300'
    }`;

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-gold-300/40 bg-warm-white/95 backdrop-blur dark:bg-stone-950/95 dark:border-stone-800">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl maroon-gradient text-gold-300 font-serif font-bold text-lg shadow-sm border border-gold-400/50">
              தி
            </div>
            <div className="leading-tight">
              <span className="block font-serif text-base sm:text-lg font-bold text-maroon-700 dark:text-gold-300">
                {t.brand.name}
              </span>
              <span className="block text-[11px] text-charcoal-light dark:text-stone-400">
                {t.brand.tamilSubtitle}
              </span>
            </div>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden lg:flex items-center gap-6" aria-label="Primary Navigation">
            <NavLink to="/" className={navLinkClass}>
              {t.nav.home}
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              {t.nav.about}
            </NavLink>
            <NavLink to="/how-it-works" className={navLinkClass}>
              {t.nav.howItWorks}
            </NavLink>
            <NavLink to="/membership" className={navLinkClass}>
              {t.nav.membership}
            </NavLink>
            <NavLink to="/member/brides" className={navLinkClass}>
              {t.nav.brides}
            </NavLink>
            <NavLink to="/member/grooms" className={navLinkClass}>
              {t.nav.grooms}
            </NavLink>
            <NavLink to="/contact" className={navLinkClass}>
              {t.nav.contact}
            </NavLink>
          </nav>

          {/* Actions */}
          <div className="hidden lg:flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 px-3 py-1.5 text-xs font-semibold text-charcoal dark:text-stone-200 hover:bg-warm-cream dark:hover:bg-stone-800 transition"
              title="Switch Language"
            >
              <Globe className="h-3.5 w-3.5 text-maroon-700 dark:text-gold-400" />
              {t.nav.switchLang}
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? t.common.lightMode : t.common.darkMode}
              className="rounded-xl border border-stone-200 dark:border-stone-700 p-2 text-charcoal dark:text-stone-200 hover:bg-warm-cream dark:hover:bg-stone-800 transition"
            >
              {darkMode ? <Sun className="h-4 w-4 text-gold-400" /> : <Moon className="h-4 w-4" />}
            </button>

            {user ? (
              <>
                <Link to={role === 'ADMIN' ? '/admin' : '/member'}>
                  <Button variant="outline" size="sm">
                    {t.nav.dashboard}
                  </Button>
                </Link>
                <Button variant="ghost" size="sm" onClick={handleLogout}>
                  {t.nav.logout}
                </Button>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="outline" size="sm">
                    {t.nav.login}
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm">
                    {t.nav.register}
                  </Button>
                </Link>
              </>
            )}

            <Link
              to="/admin/login"
              title={t.nav.adminPortal}
              className="rounded-xl p-2 text-charcoal-light hover:text-maroon-700 dark:text-stone-400 dark:hover:text-gold-300"
            >
              <Shield className="h-4 w-4" />
            </Link>
          </div>

          {/* Mobile controls */}
          <div className="flex lg:hidden items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 dark:border-stone-700 px-2.5 py-1.5 text-xs font-semibold"
            >
              <Globe className="h-3.5 w-3.5 text-maroon-700 dark:text-gold-400" />
              {t.nav.switchLang}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="rounded-lg border border-stone-200 dark:border-stone-700 p-2"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-stone-200 dark:border-stone-800 bg-warm-white dark:bg-stone-950 px-4 py-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <NavLink to="/" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm hover:bg-warm-cream dark:hover:bg-stone-900">
              {t.nav.home}
            </NavLink>
            <NavLink to="/about" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm hover:bg-warm-cream dark:hover:bg-stone-900">
              {t.nav.about}
            </NavLink>
            <NavLink to="/how-it-works" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm hover:bg-warm-cream dark:hover:bg-stone-900">
              {t.nav.howItWorks}
            </NavLink>
            <NavLink to="/membership" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm hover:bg-warm-cream dark:hover:bg-stone-900">
              {t.nav.membership}
            </NavLink>
            <NavLink to="/member/brides" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm hover:bg-warm-cream dark:hover:bg-stone-900">
              {t.nav.brides}
            </NavLink>
            <NavLink to="/member/grooms" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm hover:bg-warm-cream dark:hover:bg-stone-900">
              {t.nav.grooms}
            </NavLink>
            <NavLink to="/contact" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm hover:bg-warm-cream dark:hover:bg-stone-900">
              {t.nav.contact}
            </NavLink>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-left hover:bg-warm-cream dark:hover:bg-stone-900"
            >
              {darkMode ? <Sun className="h-4 w-4 text-gold-400" /> : <Moon className="h-4 w-4" />}
              {darkMode ? t.common.lightMode : t.common.darkMode}
            </button>
          </div>
          <div className="flex flex-col gap-2 pt-2 border-t border-stone-200 dark:border-stone-800">
            <Link to="/login" onClick={() => setMobileOpen(false)}>
              <Button variant="outline" className="w-full">
                {t.nav.login}
              </Button>
            </Link>
            <Link to="/register" onClick={() => setMobileOpen(false)}>
              <Button variant="primary" className="w-full">
                {t.nav.register}
              </Button>
            </Link>
            <Link
              to="/admin/login"
              onClick={() => setMobileOpen(false)}
              className="text-center text-xs text-charcoal-light py-1"
            >
              {t.nav.adminPortal}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};
