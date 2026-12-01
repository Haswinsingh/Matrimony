import { AxiosError } from 'axios';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassPanel } from '../../components/ui/Glass';
import { Input } from '../../components/ui/Input';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Select } from '../../components/ui/Select';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { api } from '../../services/api';

interface AdminUserRow {
  id: string;
  matrimonyId: string;
  fullName: string;
  email: string;
  role: string;
  isActive: boolean;
}

export function AdminManagementPage() {
  const { t } = useTranslation();
  const [admins, setAdmins] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE'>('FEMALE');

  const loadAdmins = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/admin/administrators');
      setAdmins(res.data.data ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdmins();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/administrators', {
        fullName,
        email,
        mobile,
        password,
        gender,
      });
      setToast({ type: 'success', text: t('admin.adminCreated') });
      setFullName('');
      setEmail('');
      setMobile('');
      setPassword('');
      await loadAdmins();
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    }
  };

  const toggleActive = async (id: string, currentActive: boolean) => {
    try {
      await api.patch(`/admin/administrators/${id}`, { isActive: !currentActive });
      await loadAdmins();
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    }
  };

  if (loading) return <LoadingSkeleton count={2} />;
  if (error) return <ErrorState onRetry={() => void loadAdmins()} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
        {t('admin.nav.admins')}
      </h1>

      <GlassPanel className="p-6">
        <form onSubmit={handleCreate} className="space-y-4">
          <h2 className="font-serif text-lg font-bold text-[#8B2452]">
            {t('admin.createAdmin')}
          </h2>
          <div className="grid sm:grid-cols-2 gap-3.5">
            <Input
              label={t('auth.fullName')}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <Input
              label={t('auth.email')}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label={t('auth.mobile')}
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
            />
            <Input
              label={t('auth.password')}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Select
              label={t('auth.profileFor')}
              value={gender}
              onChange={(e) => setGender(e.target.value as 'MALE' | 'FEMALE')}
              options={[
                { value: 'FEMALE', label: t('auth.bride') },
                { value: 'MALE', label: t('auth.groom') },
              ]}
            />
          </div>
          <Button type="submit">{t('admin.provisionAdmin')}</Button>
        </form>
      </GlassPanel>

      <GlassPanel className="p-6 space-y-3">
        {admins.map((a) => (
          <div
            key={a.id}
            className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-b border-white/60 last:border-0 text-sm"
          >
            <div>
              <p className="font-semibold text-[#8B2452]">
                {a.fullName} ({a.role})
              </p>
              <p className="text-xs text-[#77717D]">
                {a.matrimonyId} • {a.email}
              </p>
            </div>
            {a.role === 'ADMIN' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void toggleActive(a.id, a.isActive)}
              >
                {a.isActive ? t('admin.disable') : t('admin.enable')}
              </Button>
            )}
          </div>
        ))}
      </GlassPanel>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
