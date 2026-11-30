import { zodResolver } from '@hookform/resolvers/zod';
import { AxiosError } from 'axios';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { api } from '../../services/api';
import {
  resetPasswordFormSchema,
  type ResetPasswordFormValues,
} from '../../validations/auth';

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setServerError(null);
    try {
      await api.post('/auth/reset-password', values);
      navigate('/login');
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setServerError(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    }
  };

  return (
    <div className="max-w-md mx-auto my-12 px-4">
      <div className="bg-white rounded-2xl shadow-sm border border-[#D4AF37]/30 p-6 sm:p-8">
        <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
          {t('auth.resetTitle')}
        </h1>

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
            label={t('auth.resetOtp')}
            maxLength={6}
            error={errors.otp?.message}
            {...register('otp')}
          />

          <Input
            label={t('auth.newPassword')}
            type="password"
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />

          <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
            {isSubmitting ? t('auth.updatingPassword') : t('auth.resetSubmit')}
          </Button>
        </form>
      </div>
    </div>
  );
}
