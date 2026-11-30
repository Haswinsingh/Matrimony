import { zodResolver } from '@hookform/resolvers/zod';
import { AxiosError } from 'axios';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../contexts/AuthContext';
import { loginFormSchema, type LoginFormValues } from '../../validations/auth';

export function LoginPage() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [portalMode, setPortalMode] = useState<'FEMALE' | 'MALE'>('FEMALE');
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
      await login(values);
      navigate('/dashboard');
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setServerError(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-md mx-auto my-12 px-4"
    >
      <div className="bg-white rounded-2xl shadow-sm border border-[#D4AF37]/30 p-6 sm:p-8">
        <div className="grid grid-cols-2 gap-2 mb-6 p-1 bg-[#FAF6F0] rounded-lg border border-[#D4AF37]/30">
          {(['FEMALE', 'MALE'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setPortalMode(mode)}
              className={`py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                portalMode === mode
                  ? 'bg-[#6B1D2F] text-white'
                  : 'text-[#221F1F]/70 hover:text-[#6B1D2F]'
              }`}
            >
              {mode === 'MALE' ? t('auth.groom') : t('auth.bride')}
            </button>
          ))}
        </div>

        <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">{t('auth.loginTitle')}</h1>
        <p className="text-sm text-[#221F1F]/70 mt-1">{t('auth.loginSubtitle')}</p>

        {serverError && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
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

          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-xs text-[#6B1D2F] hover:underline">
              {t('auth.forgotPassword')}
            </Link>
          </div>

          <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
            {isSubmitting ? t('auth.signingIn') : t('auth.signIn')}
          </Button>
        </form>

        <p className="text-sm text-center text-[#221F1F]/70 mt-5">
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="text-[#6B1D2F] font-semibold hover:underline">
            {t('auth.createAccount')}
          </Link>
        </p>
      </div>
    </motion.div>
  );
}
