import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { api } from '../../services/api';
import {
  forgotPasswordFormSchema,
  type ForgotPasswordFormValues,
} from '../../validations/auth';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: { channel: 'EMAIL' },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    const res = await api.post('/auth/forgot-password', values);
    setSubmittedMessage(res.data.message);
  };

  return (
    <div className="max-w-md mx-auto my-12 px-4">
      <div className="bg-white rounded-2xl shadow-sm border border-[#D4AF37]/30 p-6 sm:p-8">
        <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
          {t('auth.forgotTitle')}
        </h1>
        <p className="text-sm text-[#221F1F]/70 mt-1">{t('auth.forgotSubtitle')}</p>

        {submittedMessage && (
          <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
            {submittedMessage}{' '}
            <Link to="/reset-password" className="font-semibold underline">
              {t('auth.proceedReset')}
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <Input
            label={t('auth.identifier')}
            error={errors.identifier?.message}
            {...register('identifier')}
          />

          <Select
            label={t('auth.otpChannel')}
            options={[
              { value: 'EMAIL', label: t('auth.channelEmail') },
              { value: 'MOBILE', label: t('auth.channelMobile') },
            ]}
            {...register('channel')}
          />

          <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
            {isSubmitting ? t('auth.sendingOtp') : t('auth.sendOtp')}
          </Button>
        </form>
      </div>
    </div>
  );
}
