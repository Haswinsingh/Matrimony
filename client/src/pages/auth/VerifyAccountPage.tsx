import { AxiosError } from 'axios';
import { CheckCircle2, MailCheck, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { GlassBadge, GlassPanel } from '../../components/ui/Glass';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';

export function VerifyAccountPage() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [emailOtp, setEmailOtp] = useState('');
  const [mobileOtp, setMobileOtp] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleVerify = async (type: 'email' | 'mobile') => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const otp = type === 'email' ? emailOtp : mobileOtp;
      const endpoint = type === 'email' ? '/auth/verify-email' : '/auth/verify-mobile';
      const res = await api.post(endpoint, { otp });
      setUser(res.data.data.user);
      setStatusMessage(res.data.message);
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setErrorMessage(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    }
  };

  const handleResend = async (purpose: 'EMAIL_VERIFY' | 'MOBILE_VERIFY') => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await api.post('/auth/resend-otp', { purpose });
      setStatusMessage(res.data.message);
      setCooldown(30);
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setErrorMessage(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    }
  };

  return (
    <div className="max-w-lg mx-auto my-12 px-4">
      <GlassPanel className="p-6 sm:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
            {t('auth.verifyTitle')}
          </h1>
          <p className="text-sm text-[#77717D] mt-1">{t('auth.verifySubtitle')}</p>
        </div>

        {statusMessage && (
          <div className="p-3.5 rounded-xl bg-emerald-50/90 border border-emerald-200 text-sm text-emerald-800">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50/90 border border-red-200 text-sm text-red-700"
          >
            {errorMessage}
          </div>
        )}

        <div className="p-4 sm:p-5 rounded-2xl glass-subtle space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-semibold text-sm text-[#25212A]">
              <MailCheck className="w-4 h-4 text-[#8B2452]" />
              {t('auth.verifyEmail')}
            </span>
            {user?.isEmailVerified ? (
              <GlassBadge tone="success">
                <CheckCircle2 className="w-3.5 h-3.5" /> {t('auth.verified')}
              </GlassBadge>
            ) : (
              <GlassBadge tone="warning">{t('auth.pending')}</GlassBadge>
            )}
          </div>
          {!user?.isEmailVerified && (
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                maxLength={6}
                value={emailOtp}
                onChange={(e) => setEmailOtp(e.target.value)}
                placeholder={t('auth.otpPlaceholder')}
                className="flex-1 min-w-[120px] px-3.5 py-2 rounded-[12px] glass-input text-sm"
              />
              <Button size="sm" onClick={() => void handleVerify('email')}>
                {t('auth.verifyButton')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={cooldown > 0}
                onClick={() => void handleResend('EMAIL_VERIFY')}
              >
                {cooldown > 0 ? `${t('auth.resendCode')} (${cooldown}s)` : t('auth.resendCode')}
              </Button>
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5 rounded-2xl glass-subtle space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-semibold text-sm text-[#25212A]">
              <Smartphone className="w-4 h-4 text-[#8B2452]" />
              {t('auth.verifyMobile')}
            </span>
            {user?.isMobileVerified ? (
              <GlassBadge tone="success">
                <CheckCircle2 className="w-3.5 h-3.5" /> {t('auth.verified')}
              </GlassBadge>
            ) : (
              <GlassBadge tone="warning">{t('auth.pending')}</GlassBadge>
            )}
          </div>
          {!user?.isMobileVerified && (
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                maxLength={6}
                value={mobileOtp}
                onChange={(e) => setMobileOtp(e.target.value)}
                placeholder={t('auth.otpPlaceholder')}
                className="flex-1 min-w-[120px] px-3.5 py-2 rounded-[12px] glass-input text-sm"
              />
              <Button size="sm" onClick={() => void handleVerify('mobile')}>
                {t('auth.verifyButton')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={cooldown > 0}
                onClick={() => void handleResend('MOBILE_VERIFY')}
              >
                {cooldown > 0 ? `${t('auth.resendCode')} (${cooldown}s)` : t('auth.resendCode')}
              </Button>
            </div>
          )}
        </div>

        <Button
          variant="outline"
          className="w-full"
          onClick={() => navigate('/dashboard')}
        >
          {t('auth.continueDashboard')}
        </Button>
      </GlassPanel>
    </div>
  );
}
