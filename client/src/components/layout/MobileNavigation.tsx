import { X } from 'lucide-react';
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

  if (!isOpen) return null;

  return (
    <div className="lg:hidden bg-[#4E1220] text-white border-t border-[#D4AF37]/30 px-4 py-5 space-y-4">
      <div className="flex items-center justify-between">
        <LanguageSwitcher />
        <button
          type="button"
          onClick={onClose}
          aria-label={t('nav.closeMenu')}
          className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex flex-col space-y-2" aria-label="Mobile navigation">
        {navLinks.map((link) => (
          <Link
            key={link.to}
            to={link.to}
            onClick={onClose}
            className="py-2 px-3 rounded-lg hover:bg-white/10 text-sm font-medium"
          >
            {link.label}
          </Link>
        ))}
      </nav>

      <div className="pt-3 border-t border-white/15 flex flex-col gap-2">
        {isAuthenticated ? (
          <>
            <Link to="/dashboard" onClick={onClose}>
              <Button variant="secondary" size="md" className="w-full">
                {t('nav.dashboard')} ({user?.matrimonyId})
              </Button>
            </Link>
            <Button
              variant="outline"
              size="md"
              className="w-full border-white/40 text-white hover:bg-white/10"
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
              <Button
                variant="outline"
                size="md"
                className="w-full border-white/40 text-white hover:bg-white/10"
              >
                {t('nav.login')}
              </Button>
            </Link>
            <Link to="/register" onClick={onClose}>
              <Button variant="secondary" size="md" className="w-full">
                {t('nav.register')}
              </Button>
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
