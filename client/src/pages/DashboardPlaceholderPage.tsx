import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { useAuth } from '../contexts/AuthContext';

export function DashboardPlaceholderPage() {
  const { t } = useTranslation();
  const { user, logout, logoutAll } = useAuth();

  return (
    <div className="max-w-3xl mx-auto my-10 px-4">
      <div className="bg-white rounded-2xl shadow-sm border border-[#D4AF37]/30 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6B1D2F]">
              {t('auth.matrimonyId')}: {user?.matrimonyId}
            </p>
            <h1 className="text-2xl font-serif font-bold text-[#221F1F]">
              {t('auth.welcome')}, {user?.fullName}
            </h1>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => void logout()}>
              {t('auth.logout')}
            </Button>
            <Button size="sm" onClick={() => void logoutAll()}>
              {t('auth.logoutAll')}
            </Button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 text-sm">
          <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/30">
            <span className="font-medium">{t('auth.emailVerification')}:</span>{' '}
            <span
              className={
                user?.isEmailVerified ? 'text-emerald-700 font-semibold' : 'text-amber-700'
              }
            >
              {user?.isEmailVerified ? t('auth.verified') : t('auth.pending')}
            </span>
          </div>
          <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/30">
            <span className="font-medium">{t('auth.mobileVerification')}:</span>{' '}
            <span
              className={
                user?.isMobileVerified ? 'text-emerald-700 font-semibold' : 'text-amber-700'
              }
            >
              {user?.isMobileVerified ? t('auth.verified') : t('auth.pending')}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {!user?.registrationCompleted && (
            <Link to="/complete-registration">
              <Button variant="primary" size="sm">
                {t('reg.resumeButton')}
              </Button>
            </Link>
          )}
          {(!user?.isEmailVerified || !user?.isMobileVerified) && (
            <Link to="/verify-account">
              <Button variant="secondary" size="sm">
                {t('auth.verifyTitle')}
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
