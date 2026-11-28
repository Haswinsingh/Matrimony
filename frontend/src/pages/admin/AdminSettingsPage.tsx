import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { ShieldCheck } from 'lucide-react';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { FormInput } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { ErrorState, SampleDataBanner } from '@/components/ui/StateBlocks';

export const AdminSettingsPage: React.FC = () => {
  const { t } = useI18n();
  const { isFirebaseConfigured } = useAuth();
  const [fee, setFee] = useState('100');
  const [minPorutham, setMinPorutham] = useState('6');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleSave = async () => {
    if (!isFirebaseConfigured || !functions) {
      setErrMsg('Connect Firebase configuration first to save platform settings.');
      return;
    }
    setSaving(true);
    setMsg(null);
    setErrMsg(null);
    try {
      const fn = httpsCallable(functions, 'updatePlatformSettings');
      await fn({
        registrationFeeInr: Number(fee),
        minimumPoruthamScore: Number(minPorutham),
        maintenanceMode,
      });
      setMsg('Platform settings saved and audit-logged.');
    } catch (err) {
      setErrMsg(mapFirebaseAuthError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
        {t.admin.settings}
      </h1>

      <SampleDataBanner message="Administrator role assignments require Super Admin Cloud Functions and Firebase Auth Custom Claims. Client-side admin elevation is permanently blocked." />

      {errMsg && <ErrorState message={errMsg} />}
      {msg && <SampleDataBanner message={msg} />}

      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-maroon-700 dark:text-gold-300">
          <ShieldCheck className="h-4 w-4" />
          Billing &amp; Configurable Horoscope Rules (`appSettings`)
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormInput
            label="Registration Fee (₹ INR)"
            type="number"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            hint="Read server-side by createPaymentOrder"
          />
          <FormInput
            label="Minimum Porutham Score Threshold"
            type="number"
            value={minPorutham}
            onChange={(e) => setMinPorutham(e.target.value)}
            hint="Configurable rule threshold in appSettings/horoscopeRules"
          />
        </div>

        <label className="flex items-center justify-between rounded-xl border border-stone-200 dark:border-stone-800 p-3 text-sm">
          <span>Maintenance Mode</span>
          <input
            type="checkbox"
            checked={maintenanceMode}
            onChange={(e) => setMaintenanceMode(e.target.checked)}
            className="h-4 w-4 accent-maroon-700"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to="/admin/horoscope-rules" className="text-xs font-semibold text-maroon-700 hover:underline">
            Configure Full 10 Porutham Rule Tables &amp; Audit History &rarr;
          </Link>
          <Button type="button" loading={saving} onClick={() => void handleSave()}>
            Save System Settings
          </Button>
        </div>
      </Card>
    </div>
  );
};
