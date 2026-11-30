import { ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Select } from '../../components/ui/Select';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { api } from '../../services/api';

export function PrivacySettingsPage() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [profileVisibility, setProfileVisibility] = useState<
    'PUBLIC' | 'MEMBERS_ONLY' | 'HIDDEN'
  >('MEMBERS_ONLY');
  const [showPhotosToAll, setShowPhotosToAll] = useState(true);
  const [showHoroscopeToAll, setShowHoroscopeToAll] = useState(false);
  const [contactVisibility, setContactVisibility] = useState<'MUTUAL_ACCEPT_ONLY' | 'HIDDEN'>(
    'MUTUAL_ACCEPT_ONLY',
  );
  const [discoverableInSearch, setDiscoverableInSearch] = useState(true);

  const loadSettings = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/users/me/settings');
      const p = res.data.data.privacySettings;
      setProfileVisibility(p.profileVisibility);
      setShowPhotosToAll(p.showPhotosToAll);
      setShowHoroscopeToAll(p.showHoroscopeToAll);
      setContactVisibility(p.contactVisibility);
      setDiscoverableInSearch(p.discoverableInSearch);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSettings();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/users/me/settings', {
        profileVisibility,
        showPhotosToAll,
        showHoroscopeToAll,
        contactVisibility,
        discoverableInSearch,
      });
      setToast({ type: 'success', text: t('dash.privacy.saved') });
    } catch {
      setToast({ type: 'error', text: t('common.errorDescription') });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSkeleton count={2} />;
  if (error) return <ErrorState onRetry={() => void loadSettings()} />;

  return (
    <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-6 sm:p-8 shadow-sm space-y-6">
      <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
        {t('dash.nav.privacy')}
      </h1>

      <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/40 flex items-start gap-3 text-sm text-[#221F1F]/80">
        <ShieldCheck className="w-5 h-5 text-[#6B1D2F] shrink-0 mt-0.5" />
        <p>{t('common.privacyNote')}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <Select
          label={t('dash.privacy.profileVisibility')}
          value={profileVisibility}
          onChange={(e) =>
            setProfileVisibility(e.target.value as 'PUBLIC' | 'MEMBERS_ONLY' | 'HIDDEN')
          }
          options={[
            { value: 'MEMBERS_ONLY', label: t('dash.privacy.membersOnly') },
            { value: 'PUBLIC', label: t('dash.privacy.publicSummary') },
            { value: 'HIDDEN', label: t('dash.privacy.hidden') },
          ]}
        />

        <Select
          label={t('dash.privacy.contactVisibility')}
          value={contactVisibility}
          onChange={(e) =>
            setContactVisibility(e.target.value as 'MUTUAL_ACCEPT_ONLY' | 'HIDDEN')
          }
          options={[
            { value: 'MUTUAL_ACCEPT_ONLY', label: t('dash.privacy.mutualOnly') },
            { value: 'HIDDEN', label: t('dash.privacy.hidden') },
          ]}
        />

        <div className="space-y-3 pt-2">
          <label className="flex items-center gap-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={showPhotosToAll}
              onChange={(e) => setShowPhotosToAll(e.target.checked)}
              className="accent-[#6B1D2F]"
            />
            <span>{t('dash.privacy.showPhotos')}</span>
          </label>

          <label className="flex items-center gap-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={showHoroscopeToAll}
              onChange={(e) => setShowHoroscopeToAll(e.target.checked)}
              className="accent-[#6B1D2F]"
            />
            <span>{t('dash.privacy.showHoroscope')}</span>
          </label>

          <label className="flex items-center gap-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={discoverableInSearch}
              onChange={(e) => setDiscoverableInSearch(e.target.checked)}
              className="accent-[#6B1D2F]"
            />
            <span>{t('dash.privacy.discoverable')}</span>
          </label>
        </div>

        <div className="flex justify-end">
          <Button type="submit" isLoading={saving} size="lg">
            {t('dash.saveChanges')}
          </Button>
        </div>
      </form>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
