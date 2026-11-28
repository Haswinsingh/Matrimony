import React, { useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { Lock } from 'lucide-react';
import type { ProfilePrivateDocument, PublicProfileDocument } from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FormSelect } from '@/components/ui/Input';
import { ErrorState, LoadingState, SampleDataBanner } from '@/components/ui/StateBlocks';

export const AccountSettingsPage: React.FC = () => {
  const { lang, setLang, t } = useI18n();
  const { isFirebaseConfigured } = useAuth();

  const [visibility, setVisibility] = useState<'ON_REQUEST' | 'HIDDEN'>('ON_REQUEST');
  const [allowWhatsApp, setAllowWhatsApp] = useState(true);
  const [discoverable, setDiscoverable] = useState(true);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !functions) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const fn = httpsCallable<
          unknown,
          { exists: boolean; profile: PublicProfileDocument | null; profilePrivate: ProfilePrivateDocument | null }
        >(functions, 'getMyProfile');
        const res = await fn({});
        if (res.data.profile) setDiscoverable(res.data.profile.isDiscoverable);
        if (res.data.profilePrivate) {
          setVisibility(res.data.profilePrivate.contactVisibility);
          setAllowWhatsApp(res.data.profilePrivate.allowWhatsAppOnAccept);
        }
      } catch (err) {
        setErrMsg(mapFirebaseAuthError(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [isFirebaseConfigured]);

  const handleSave = async () => {
    if (!isFirebaseConfigured || !functions) {
      setMsg('Preferences updated locally for preview.');
      return;
    }
    setSaving(true);
    setMsg(null);
    setErrMsg(null);
    try {
      const fn = httpsCallable(functions, 'updateMyProfile');
      await fn({
        isDiscoverable: discoverable,
        contactVisibility: visibility,
        allowWhatsAppOnAccept: allowWhatsApp,
      });
      setMsg('Privacy and discovery settings saved.');
    } catch (err) {
      setErrMsg(mapFirebaseAuthError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading privacy settings..." />;

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
        {t.member.accountSettings}
      </h1>

      {errMsg && <ErrorState message={errMsg} />}
      {msg && <SampleDataBanner message={msg} />}

      <Card className="p-6 space-y-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-maroon-700 dark:text-gold-300">
          <Lock className="h-4 w-4" />
          Contact &amp; Discovery Privacy
        </div>

        <FormSelect
          label="Contact Visibility"
          value={visibility}
          onChange={(e) => setVisibility(e.target.value as 'ON_REQUEST' | 'HIDDEN')}
          hint="Controls whether approved peers can view contact details after request acceptance."
        >
          <option value="ON_REQUEST">Share Only After Mutual Request Acceptance</option>
          <option value="HIDDEN">Keep Contact Hidden Completely</option>
        </FormSelect>

        <label className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 dark:border-stone-800 p-3.5 text-sm cursor-pointer">
          <div>
            <span className="font-medium block">Allow WhatsApp Contact on Accept</span>
            <span className="text-xs text-charcoal-light">
              WhatsApp link is generated only when you accept a request and enable this toggle.
            </span>
          </div>
          <input
            type="checkbox"
            checked={allowWhatsApp}
            onChange={(e) => setAllowWhatsApp(e.target.checked)}
            className="h-4 w-4 accent-maroon-700"
          />
        </label>

        <label className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 dark:border-stone-800 p-3.5 text-sm cursor-pointer">
          <div>
            <span className="font-medium block">Profile Discoverable in Search</span>
            <span className="text-xs text-charcoal-light">
              Disable temporarily to hide your approved profile without deleting it.
            </span>
          </div>
          <input
            type="checkbox"
            checked={discoverable}
            onChange={(e) => setDiscoverable(e.target.checked)}
            className="h-4 w-4 accent-maroon-700"
          />
        </label>

        <FormSelect
          label="Preferred Language"
          value={lang}
          onChange={(e) => setLang(e.target.value as 'en' | 'ta')}
        >
          <option value="en">English</option>
          <option value="ta">தமிழ் (Tamil)</option>
        </FormSelect>

        <div className="flex justify-end">
          <Button type="button" loading={saving} onClick={() => void handleSave()}>
            Save Privacy Preferences
          </Button>
        </div>
      </Card>
    </div>
  );
};
