import React, { useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { ExternalLink, Lock, Save, Upload } from 'lucide-react';
import type {
  DoshamPreference,
  HoroscopeDetailsDocument,
  HoroscopeHouse,
  HoroscopeVisibility,
} from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { uploadMemberFile } from '@/lib/storageUpload';
import { TAMIL_NAKSHATRAS, TAMIL_RASIS } from '@/lib/constants';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FormInput, FormSelect } from '@/components/ui/Input';
import { ErrorState, LoadingState, SampleDataBanner } from '@/components/ui/StateBlocks';
import {
  SouthIndianChart,
  createEmptyHoroscopeHouses,
} from '@/components/horoscope/SouthIndianChart';

export const HoroscopeDetailsPage: React.FC = () => {
  const { lang, t } = useI18n();
  const { isFirebaseConfigured, user } = useAuth();

  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [rasi, setRasi] = useState('Mesham');
  const [nakshatra, setNakshatra] = useState('Ashwini');
  const [pada, setPada] = useState<string>('1');
  const [lagnam, setLagnam] = useState('Mesham');
  const [gothram, setGothram] = useState('');
  const [dosham, setDosham] = useState<DoshamPreference>('NOT_SPECIFIED');
  const [doshamDetails, setDoshamDetails] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [birthTime, setBirthTime] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [rasiChart, setRasiChart] = useState<HoroscopeHouse[]>(createEmptyHoroscopeHouses());
  const [navamsamChart, setNavamsamChart] = useState<HoroscopeHouse[]>(createEmptyHoroscopeHouses());
  const [horoscopeDocPath, setHoroscopeDocPath] = useState<string | null>(null);
  const [horoscopeVisibility, setHoroscopeVisibility] = useState<HoroscopeVisibility>('MEMBERS');
  const [allowCompatibilityCheck, setAllowCompatibilityCheck] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !functions || !user) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const fn = httpsCallable<
          unknown,
          { exists: boolean; details: HoroscopeDetailsDocument | null }
        >(functions, 'getMyHoroscopeDetails');
        const res = await fn({});
        const d = res.data.details;
        if (d) {
          if (d.rasi) setRasi(d.rasi);
          if (d.nakshatra) setNakshatra(d.nakshatra);
          setPada(d.pada ? String(d.pada) : '');
          if (d.lagnam) setLagnam(d.lagnam);
          setGothram(d.gothram || '');
          setDosham(d.dosham ?? 'NOT_SPECIFIED');
          setDoshamDetails(d.doshamDetails ?? '');
          setBirthDate(d.birthDate || '');
          setBirthTime(d.birthTime || '');
          setBirthPlace(d.birthPlace || '');
          if (d.rasiChart?.length === 12) setRasiChart(d.rasiChart);
          if (d.navamsamChart?.length === 12) setNavamsamChart(d.navamsamChart);
          setHoroscopeDocPath(d.horoscopeDocPath ?? null);
          setHoroscopeVisibility(d.horoscopeVisibility ?? 'MEMBERS');
          setAllowCompatibilityCheck(d.allowCompatibilityCheck ?? true);
        }
      } catch (err) {
        setErrorMsg(mapFirebaseAuthError(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [isFirebaseConfigured, user]);

  const handleUploadJathagam = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const result = await uploadMemberFile(user.uid, file, 'HOROSCOPE_DOC', {
        onProgress: (pct) => setUploadPct(pct),
      });
      setHoroscopeDocPath(result.storagePath);
      setSuccessMsg(`Jathagam uploaded (${result.fileName}). Click Save Horoscope Details to persist.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Horoscope upload failed.');
    } finally {
      setUploading(false);
      setUploadPct(0);
    }
  };

  const handleOpenSignedDoc = async () => {
    if (!functions || !user) return;
    setErrorMsg(null);
    try {
      const fn = httpsCallable<unknown, { signedUrl: string; expiresInSeconds: number }>(
        functions,
        'getHoroscopeAccessUrl'
      );
      const res = await fn({ targetUid: user.uid });
      window.open(res.data.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isFirebaseConfigured || !functions) {
      setSuccessMsg('Preview changes stored in current browser session (Firebase not configured).');
      return;
    }

    setSaving(true);
    try {
      const fn = httpsCallable(functions, 'updateMyHoroscopeDetails');
      await fn({
        rasi,
        nakshatra,
        pada: pada ? (Number(pada) as 1 | 2 | 3 | 4) : null,
        lagnam,
        gothram,
        dosham,
        doshamDetails: doshamDetails.trim() || null,
        birthDate,
        birthTime,
        birthPlace,
        rasiChart,
        navamsamChart,
        horoscopeDocPath,
        horoscopeVisibility,
        allowCompatibilityCheck,
      });
      setSuccessMsg(
        lang === 'ta'
          ? 'ஜாதக விவரங்கள் மற்றும் தனியுரிமை அமைப்புகள் சேமிக்கப்பட்டன.'
          : 'Horoscope details, South Indian charts, and privacy settings saved.'
      );
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading your horoscope details..." />;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {!isFirebaseConfigured && <Badge variant="gold">{t.common.sampleBadge}</Badge>}
          <h1 className="mt-1 font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
            {t.horoscope.detailsPageTitle}
          </h1>
          <p className="text-sm text-charcoal-muted dark:text-stone-400">
            {t.horoscope.detailsPageSubtitle}
          </p>
        </div>
        <Button type="submit" loading={saving} leftIcon={<Save className="h-4 w-4" />}>
          Save Horoscope Details
        </Button>
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}
      {successMsg && <SampleDataBanner message={successMsg} />}

      {/* Public Summary & Astrology Attributes */}
      <Card className="p-6 space-y-4">
        <h2 className="font-serif text-lg font-semibold text-maroon-700 dark:text-gold-300">
          Rasi, Nakshatra, Pada &amp; Dosham Details
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <FormSelect
            label={t.horoscope.rasiLabel}
            value={rasi}
            onChange={(e) => setRasi(e.target.value)}
          >
            {TAMIL_RASIS.map((r) => (
              <option key={r.value} value={r.value}>
                {lang === 'ta' ? r.ta : r.en}
              </option>
            ))}
          </FormSelect>
          <FormSelect
            label={t.horoscope.nakshatraLabel}
            value={nakshatra}
            onChange={(e) => setNakshatra(e.target.value)}
          >
            {TAMIL_NAKSHATRAS.map((n) => (
              <option key={n.value} value={n.value}>
                {lang === 'ta' ? n.ta : n.en}
              </option>
            ))}
          </FormSelect>
          <FormSelect
            label={t.horoscope.padaLabel}
            value={pada}
            onChange={(e) => setPada(e.target.value)}
          >
            <option value="">Not Specified</option>
            <option value="1">Pada 1 (பாதம் 1)</option>
            <option value="2">Pada 2 (பாதம் 2)</option>
            <option value="3">Pada 3 (பாதம் 3)</option>
            <option value="4">Pada 4 (பாதம் 4)</option>
          </FormSelect>
          <FormSelect
            label={t.horoscope.lagnamLabel}
            value={lagnam}
            onChange={(e) => setLagnam(e.target.value)}
          >
            {TAMIL_RASIS.map((r) => (
              <option key={r.value} value={r.value}>
                {lang === 'ta' ? r.ta : r.en}
              </option>
            ))}
          </FormSelect>
          <FormInput
            label={t.horoscope.gothramLabel}
            value={gothram}
            onChange={(e) => setGothram(e.target.value)}
            placeholder="e.g. Bharadwaj"
          />
          <FormSelect
            label={t.horoscope.doshamLabel}
            value={dosham}
            onChange={(e) => setDosham(e.target.value as DoshamPreference)}
          >
            <option value="NOT_SPECIFIED">Not Specified</option>
            <option value="NO_DOSHAM">No Dosham (தோஷம் இல்லை)</option>
            <option value="CHEVVAI">Chevvai Dosham (செவ்வாய் தோஷம்)</option>
            <option value="RAHU_KETU">Rahu-Ketu / Naga Dosham</option>
            <option value="ANY">Other / Any</option>
          </FormSelect>
        </div>

        <FormInput
          label="Dosham Notes (Optional)"
          value={doshamDetails}
          onChange={(e) => setDoshamDetails(e.target.value)}
          placeholder="Optional traditional notes"
        />
      </Card>

      {/* Private Birth Details & Privacy Consent */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2 text-maroon-700 dark:text-gold-300 font-semibold text-sm">
          <Lock className="h-4 w-4" />
          Private Birth Details &amp; Horoscope Consent Controls
        </div>
        <p className="text-xs text-charcoal-muted dark:text-stone-400">
          Exact birth date, exact birth time, birthplace, and uploaded Jathagam storage paths remain strictly private in <code>horoscopeDetails/&#123;uid&#125;</code> and are never exposed in search results or Porutham compatibility reports.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormInput
            label={t.horoscope.birthDateLabel}
            type="date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
          />
          <FormInput
            label={t.horoscope.birthTimeLabel}
            type="time"
            value={birthTime}
            onChange={(e) => setBirthTime(e.target.value)}
          />
          <FormInput
            label={t.horoscope.birthPlaceLabel}
            value={birthPlace}
            onChange={(e) => setBirthPlace(e.target.value)}
            placeholder="e.g. Madurai, Tamil Nadu"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <FormSelect
            label="Horoscope & Chart Visibility"
            value={horoscopeVisibility}
            onChange={(e) => setHoroscopeVisibility(e.target.value as HoroscopeVisibility)}
          >
            <option value="MEMBERS">Approved Members (Rasi, Nakshatra &amp; Charts for Compatibility)</option>
            <option value="AUTHORIZED_ONLY">Authorized Contacts Only (After Accepted Request)</option>
            <option value="HIDDEN">Hidden (Disable Peer Viewing &amp; Compatibility)</option>
          </FormSelect>
          <label className="flex items-center justify-between rounded-xl border border-stone-200 dark:border-stone-800 p-3 text-sm mt-auto">
            <span>Allow Porutham Compatibility Checks</span>
            <input
              type="checkbox"
              checked={allowCompatibilityCheck}
              onChange={(e) => setAllowCompatibilityCheck(e.target.checked)}
              className="h-4 w-4 accent-maroon-700"
            />
          </label>
        </div>

        <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs space-y-0.5">
            <p className="font-semibold">{t.horoscope.uploadLabel}</p>
            <p className="text-charcoal-light">
              {horoscopeDocPath ? `Stored securely: ${horoscopeDocPath}` : 'No document uploaded yet (PDF/Image up to 10 MB).'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {horoscopeDocPath && isFirebaseConfigured && (
              <Button type="button" size="sm" variant="outline" onClick={() => void handleOpenSignedDoc()}>
                <ExternalLink className="h-3.5 w-3.5" />
                View Signed Copy
              </Button>
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-maroon-700 px-3 py-2 text-xs font-semibold text-white hover:bg-maroon-800">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? `Uploading ${uploadPct}%` : 'Upload Jathagam'}
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={uploading || !isFirebaseConfigured}
                onChange={(e) => void handleUploadJathagam(e)}
              />
            </label>
          </div>
        </div>
      </Card>

      {/* Interactive South Indian Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <SouthIndianChart
            title={t.horoscope.rasiChartTitle}
            subtitle={`${rasi} • ${nakshatra}`}
            houses={rasiChart}
            editable
            onChange={setRasiChart}
          />
        </Card>
        <Card className="p-5">
          <SouthIndianChart
            title={t.horoscope.navamsamChartTitle}
            subtitle={`Lagnam: ${lagnam}`}
            houses={navamsamChart}
            editable
            onChange={setNavamsamChart}
          />
        </Card>
      </div>

      <p className="text-xs text-charcoal-light">{t.common.disclaimerHoroscope}</p>
    </form>
  );
};
