import { zodResolver } from '@hookform/resolvers/zod';
import { AxiosError } from 'axios';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { GlassPanel } from '../../components/ui/Glass';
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
    <div className="max-w-md mx-auto my-14 px-4">
      <GlassPanel className="p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#8B2452]/10 flex items-center justify-center text-[#8B2452]">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
            {t('auth.resetTitle')}
          </h1>
        </div>

        {serverError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50/90 border border-red-200 text-sm text-red-700"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
      </GlassPanel>
    </div>
  );
}
