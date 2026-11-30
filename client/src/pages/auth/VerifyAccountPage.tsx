import { AxiosError } from 'axios';
import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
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
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setErrorMessage(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    }
  };

  return (
    <div className="max-w-lg mx-auto my-12 px-4">
      <div className="bg-white rounded-2xl shadow-sm border border-[#D4AF37]/30 p-6 sm:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
            {t('auth.verifyTitle')}
          </h1>
          <p className="text-sm text-[#221F1F]/70 mt-1">{t('auth.verifySubtitle')}</p>
        </div>

        {statusMessage && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
          >
            {errorMessage}
          </div>
        )}

        <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/30 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-medium text-sm">{t('auth.verifyEmail')}</span>
            {user?.isEmailVerified ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" /> {t('auth.verified')}
              </span>
            ) : (
              <span className="text-xs text-amber-700 font-medium">{t('auth.pending')}</span>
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
                className="flex-1 min-w-[120px] px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
              />
              <Button size="sm" onClick={() => void handleVerify('email')}>
                {t('auth.verifyButton')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleResend('EMAIL_VERIFY')}
              >
                {t('auth.resendCode')}
              </Button>
            </div>
          )}
        </div>

        <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/30 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-medium text-sm">{t('auth.verifyMobile')}</span>
            {user?.isMobileVerified ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" /> {t('auth.verified')}
              </span>
            ) : (
              <span className="text-xs text-amber-700 font-medium">{t('auth.pending')}</span>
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
                className="flex-1 min-w-[120px] px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
              />
              <Button size="sm" onClick={() => void handleVerify('mobile')}>
                {t('auth.verifyButton')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleResend('MOBILE_VERIFY')}
              >
                {t('auth.resendCode')}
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
      </div>
    </div>
  );
}
