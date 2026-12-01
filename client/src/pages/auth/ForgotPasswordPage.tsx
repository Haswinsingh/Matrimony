import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { GlassPanel } from '../../components/ui/Glass';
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
    <div className="max-w-md mx-auto my-14 px-4">
      <GlassPanel className="p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#8B2452]/10 flex items-center justify-center text-[#8B2452]">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
              {t('auth.forgotTitle')}
            </h1>
            <p className="text-xs sm:text-sm text-[#77717D]">{t('auth.forgotSubtitle')}</p>
          </div>
        </div>

        {submittedMessage && (
          <div className="p-3.5 rounded-xl bg-emerald-50/90 border border-emerald-200 text-sm text-emerald-800">
            {submittedMessage}{' '}
            <Link to="/reset-password" className="font-semibold underline">
              {t('auth.proceedReset')}
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
      </GlassPanel>
    </div>
  );
}
