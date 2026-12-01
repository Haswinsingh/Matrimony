import { zodResolver } from '@hookform/resolvers/zod';
import { AxiosError } from 'axios';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Input } from '../../components/ui/Input';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'Minimum 8 characters')
    .regex(/[A-Z]/, 'Must contain uppercase')
    .regex(/[a-z]/, 'Must contain lowercase')
    .regex(/\d/, 'Must contain a number')
    .regex(/[^A-Za-z0-9]/, 'Must contain a special character'),
});

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export function AccountSettingsPage() {
  const { t } = useTranslation();
  const { user, logout, logoutAll } = useAuth();
  const [activeSessionCount, setActiveSessionCount] = useState<number>(1);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [deactivateReason, setDeactivateReason] = useState('');

  useEffect(() => {
    api
      .get('/users/me/settings')
      .then((res) => setActiveSessionCount(res.data.data.activeSessionCount ?? 1))
      .catch(() => {});
  }, []);

  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
  });

  const onChangePassword = form.handleSubmit(async (vals) => {
    try {
      await api.post('/auth/change-password', vals);
      setToast({ type: 'success', text: t('dash.settings.passwordUpdated') });
      form.reset();
      await logout();
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    }
  });

  const handleDeactivate = async () => {
    try {
      await api.post('/users/me/deactivate', { reason: deactivateReason });
      setConfirmDeactivate(false);
      await logout();
    } catch {
      setToast({ type: 'error', text: t('common.errorDescription') });
      setConfirmDeactivate(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-[26px] p-6 sm:p-8 space-y-5">
        <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
          {t('dash.settings.changePassword')}
        </h1>
        <form onSubmit={onChangePassword} className="space-y-4 max-w-md">
          <Input
            label={t('dash.settings.currentPassword')}
            type="password"
            error={form.formState.errors.currentPassword?.message}
            {...form.register('currentPassword')}
          />
          <Input
            label={t('auth.newPassword')}
            type="password"
            error={form.formState.errors.newPassword?.message}
            {...form.register('newPassword')}
          />
          <Button type="submit" isLoading={form.formState.isSubmitting}>
            {t('dash.settings.updatePassword')}
          </Button>
        </form>
      </div>

      <div className="glass-panel rounded-[26px] p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-serif font-bold text-[#8B2452]">
            {t('dash.settings.sessionsTitle')}
          </h2>
          {user && (
            <span className="inline-flex items-center px-3 py-1 rounded-full glass-subtle text-xs font-semibold text-[#8B2452]">
              {user.matrimonyId} • {user.gender === 'MALE' ? 'Male Portal' : 'Female Portal'}
            </span>
          )}
        </div>
        <p className="text-sm text-[#77717D]">
          {t('dash.settings.activeSessions', { count: activeSessionCount })}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => void logout()}>
            {t('auth.logout')}
          </Button>
          <Button variant="primary" onClick={() => setConfirmLogoutAll(true)}>
            {t('auth.logoutAll')}
          </Button>
        </div>
      </div>

      <div className="glass-panel rounded-[26px] border-red-200/80 p-6 sm:p-8 space-y-4">
        <h2 className="text-lg font-serif font-bold text-red-700">
          {t('dash.settings.deactivateTitle')}
        </h2>
        <p className="text-sm text-[#77717D]">{t('dash.settings.deactivateDesc')}</p>
        <input
          type="text"
          value={deactivateReason}
          onChange={(e) => setDeactivateReason(e.target.value)}
          placeholder={t('dash.settings.deactivatePlaceholder')}
          className="w-full max-w-md px-3.5 py-2.5 rounded-[13px] glass-input text-sm focus:outline-none"
        />
        <div>
          <Button
            variant="outline"
            className="!border-red-500/50 !text-red-700 hover:!bg-red-50/80"
            onClick={() => setConfirmDeactivate(true)}
          >
            {t('dash.settings.deactivateButton')}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmLogoutAll}
        title={t('auth.logoutAll')}
        description={t('dash.settings.logoutAllConfirm')}
        confirmLabel={t('dash.confirm')}
        cancelLabel={t('dash.cancel')}
        onConfirm={() => {
          setConfirmLogoutAll(false);
          void logoutAll();
        }}
        onCancel={() => setConfirmLogoutAll(false)}
      />

      <ConfirmDialog
        isOpen={confirmDeactivate}
        title={t('dash.settings.deactivateTitle')}
        description={t('dash.settings.deactivateConfirm')}
        confirmLabel={t('dash.confirm')}
        cancelLabel={t('dash.cancel')}
        onConfirm={() => void handleDeactivate()}
        onCancel={() => setConfirmDeactivate(false)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
