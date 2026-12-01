import { Shield, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../ui/Button';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';

interface MobileNavigationProps {
  isOpen: boolean;
  onClose: () => void;
  navLinks: Array<{ to: string; label: string }>;
}

export function MobileNavigation({ isOpen, onClose, navLinks }: MobileNavigationProps) {
  const { t } = useTranslation();
  const { isAuthenticated, user, logout } = useAuth();
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  if (!isOpen) return null;

  return (
    <div className="lg:hidden mt-2 max-w-7xl mx-auto glass-panel rounded-2xl px-4 py-5 space-y-4">
      <div className="flex items-center justify-between">
        <LanguageSwitcher />
        <button
          type="button"
          onClick={onClose}
          aria-label={t('nav.closeMenu')}
          className="p-2 rounded-xl glass-subtle text-[#8B2452] hover:bg-white/80 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex flex-col space-y-1" aria-label="Mobile navigation">
        {navLinks.map((link) => (
          <Link
            key={link.to}
            to={link.to}
            onClick={onClose}
            className="py-2.5 px-3.5 rounded-xl hover:bg-white/70 text-sm font-medium text-[#25212A] hover:text-[#8B2452] transition-colors"
          >
            {link.label}
          </Link>
        ))}
      </nav>

      <div className="pt-3 border-t border-[#8B2452]/10 flex flex-col gap-2">
        {isAuthenticated ? (
          <>
            <Link to="/dashboard" onClick={onClose}>
              <Button variant="secondary" size="md" className="w-full">
                {t('nav.dashboard')} ({user?.matrimonyId})
              </Button>
            </Link>
            {isAdmin && (
              <Link to="/admin" onClick={onClose}>
                <Button variant="outline" size="md" className="w-full">
                  <Shield className="w-4 h-4" />
                  <span>Admin Dashboard</span>
                </Button>
              </Link>
            )}
            <Button
              variant="outline"
              size="md"
              className="w-full"
              onClick={() => {
                void logout();
                onClose();
              }}
            >
              {t('nav.logout')}
            </Button>
          </>
        ) : (
          <>
            <Link to="/login" onClick={onClose}>
              <Button variant="outline" size="md" className="w-full">
                {t('nav.login')}
              </Button>
            </Link>
            <Link to="/register" onClick={onClose}>
              <Button variant="primary" size="md" className="w-full">
                {t('nav.register')}
              </Button>
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
