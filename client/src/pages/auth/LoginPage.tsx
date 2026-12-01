import { zodResolver } from '@hookform/resolvers/zod';
import { AxiosError } from 'axios';
import { motion } from 'framer-motion';
import { CheckCircle2, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { GlassPanel } from '../../components/ui/Glass';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../contexts/AuthContext';
import type { Gender } from '../../types/auth';
import { loginFormSchema, type LoginFormValues } from '../../validations/auth';

interface LoginPageProps {
  defaultPortal?: Gender;
  lockedPortal?: boolean;
}

export function LoginPage({ defaultPortal = 'FEMALE', lockedPortal = false }: LoginPageProps) {
  const { t } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [portalMode, setPortalMode] = useState<'FEMALE' | 'MALE' | 'ADMIN'>(defaultPortal);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const authenticatedUser = await login({
        identifier: values.identifier,
        password: values.password,
        ...(portalMode !== 'ADMIN' ? { portalGender: portalMode } : {}),
      });

      if (authenticatedUser.role === 'ADMIN' || authenticatedUser.role === 'SUPER_ADMIN') {
        navigate('/admin');
        return;
      }

      navigate(authenticatedUser.gender === 'MALE' ? '/dashboard/male' : '/dashboard/female');
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setServerError(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    }
  };

  const portalLabel =
    portalMode === 'MALE'
      ? t('auth.groom')
      : portalMode === 'FEMALE'
        ? t('auth.bride')
        : 'Administrator';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="max-w-5xl mx-auto my-10 sm:my-14 px-4"
    >
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="hidden lg:flex lg:col-span-5 glass-brand rounded-[28px] p-8 text-white flex-col justify-between relative overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute -bottom-16 -right-16 w-56 h-56 rounded-full bg-[#D6A84F]/25 blur-3xl pointer-events-none"
          />
          <div className="space-y-4 relative z-10">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-[#F4D078]">
              <ShieldCheck className="w-4 h-4" />
              {t('hero.badge')}
            </span>
            <h2 className="text-3xl font-serif font-bold leading-tight">{t('hero.title')}</h2>
            <p className="text-sm text-white/80 leading-relaxed">{t('hero.subtitle')}</p>
          </div>

          <div className="space-y-3 relative z-10">
            {[t('hero.trust1'), t('hero.trust2'), t('hero.trust3')].map((item) => (
              <div
                key={item}
                className="flex items-center gap-2.5 text-xs text-white/90 bg-white/10 backdrop-blur-md px-3.5 py-2.5 rounded-xl border border-white/15"
              >
                <CheckCircle2 className="w-4 h-4 text-[#F4D078] shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 flex items-center">
          <GlassPanel className="w-full p-6 sm:p-9">
            {lockedPortal ? (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl glass-subtle">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#8B2452]">
                  <UserCheck className="w-4 h-4" />
                  <span>{portalLabel} Portal</span>
                </span>
                <Link
                  to={portalMode === 'MALE' ? '/login/female' : '/login/male'}
                  className="text-xs font-semibold text-[#8B2452] hover:underline"
                >
                  Switch to {portalMode === 'MALE' ? t('auth.bride') : t('auth.groom')} Login →
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5 mb-6 p-1.5 glass-subtle rounded-2xl">
                {(['FEMALE', 'MALE', 'ADMIN'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setPortalMode(mode);
                      setServerError(null);
                    }}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      portalMode === mode
                        ? 'bg-[#8B2452] text-white shadow-sm'
                        : 'text-[#77717D] hover:text-[#8B2452]'
                    }`}
                  >
                    {mode === 'MALE'
                      ? t('auth.groom')
                      : mode === 'FEMALE'
                        ? t('auth.bride')
                        : 'Admin'}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#8B2452]/10 flex items-center justify-center text-[#8B2452]">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
                  {t('auth.loginTitle')}
                </h1>
                <p className="text-xs sm:text-sm text-[#77717D]">
                  {t('auth.loginSubtitle')} • {portalLabel}
                </p>
              </div>
            </div>

            {serverError && (
              <div
                role="alert"
                className="mt-5 p-3.5 rounded-xl bg-red-50/95 border border-red-200 text-sm text-red-700"
              >
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
              <Input
                label={t('auth.identifier')}
                error={errors.identifier?.message}
                {...register('identifier')}
              />

              <Input
                label={t('auth.password')}
                type="password"
                error={errors.password?.message}
                {...register('password')}
              />

              <div className="flex items-center justify-between text-xs">
                <div className="flex gap-3">
                  <Link to="/login/female" className="text-[#77717D] hover:text-[#8B2452]">
                    Bride Portal
                  </Link>
                  <Link to="/login/male" className="text-[#77717D] hover:text-[#8B2452]">
                    Groom Portal
                  </Link>
                </div>
                <Link
                  to="/forgot-password"
                  className="font-medium text-[#8B2452] hover:underline"
                >
                  {t('auth.forgotPassword')}
                </Link>
              </div>

              <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
                {isSubmitting ? t('auth.signingIn') : t('auth.signIn')}
              </Button>
            </form>

            <p className="text-sm text-center text-[#77717D] mt-6">
              {t('auth.noAccount')}{' '}
              <Link to="/register" className="text-[#8B2452] font-semibold hover:underline">
                {t('auth.createAccount')}
              </Link>
            </p>
          </GlassPanel>
        </div>
      </div>
    </motion.div>
  );
}
