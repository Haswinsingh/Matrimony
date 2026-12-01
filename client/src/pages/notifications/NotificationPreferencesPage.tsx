import { ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassPanel } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { api } from '../../services/api';

export function NotificationPreferencesPage() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [prefs, setPrefs] = useState({
    emailEnabled: true,
    smsEnabled: true,
    inAppEnabled: true,
    matchNotifications: true,
    interestNotifications: true,
    membershipNotifications: true,
    marketingNotifications: false,
  });

  const loadPrefs = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/notification-preferences');
      setPrefs(res.data.data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPrefs();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/notification-preferences', prefs);
      setToast({ type: 'success', text: t('notif.prefsSaved') });
    } catch {
      setToast({ type: 'error', text: t('common.errorDescription') });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSkeleton count={2} />;
  if (error) return <ErrorState onRetry={() => void loadPrefs()} />;

  return (
    <GlassPanel className="p-6 sm:p-8 space-y-6">
      <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
        {t('notif.preferencesNav')}
      </h1>

      <div className="p-4 rounded-2xl glass-subtle flex items-start gap-2.5 text-xs text-[#25212A]/85">
        <ShieldCheck className="w-4 h-4 text-[#8B2452] shrink-0 mt-0.5" />
        <span>{t('notif.securityMandatoryNote')}</span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
        {(
          [
            ['emailEnabled', t('notif.prefEmail')],
            ['smsEnabled', t('notif.prefSms')],
            ['inAppEnabled', t('notif.prefInApp')],
            ['matchNotifications', t('notif.prefMatch')],
            ['interestNotifications', t('notif.prefInterest')],
            ['membershipNotifications', t('notif.prefMembership')],
            ['marketingNotifications', t('notif.prefMarketing')],
          ] as const
        ).map(([key, label]) => (
          <label
            key={key}
            className="flex items-center gap-3 p-3 rounded-xl glass-subtle cursor-pointer"
          >
            <input
              type="checkbox"
              checked={prefs[key]}
              onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
              className="accent-[#8B2452]"
            />
            <span className="text-[#25212A]">{label}</span>
          </label>
        ))}

        <div className="pt-3 flex justify-end">
          <Button type="submit" isLoading={saving}>
            {t('dash.saveChanges')}
          </Button>
        </div>
      </form>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </GlassPanel>
  );
}
