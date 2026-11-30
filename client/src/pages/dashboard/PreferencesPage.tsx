import { zodResolver } from '@hookform/resolvers/zod';
import { AxiosError } from 'axios';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Select } from '../../components/ui/Select';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { api } from '../../services/api';
import { step6Schema } from '../../validations/registration';

export function PreferencesPage() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const form = useForm({
    resolver: zodResolver(step6Schema),
  });

  const loadPreferences = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/preferences/me');
      const p = res.data.data;
      form.reset({
        ageMin: p.ageRange?.min ?? 21,
        ageMax: p.ageRange?.max ?? 35,
        heightMin: p.heightRangeCm?.min ?? 150,
        heightMax: p.heightRangeCm?.max ?? 190,
        maritalStatus: p.maritalStatuses?.[0] ?? 'NEVER_MARRIED',
        religionsText: (p.religions ?? []).join(', '),
        castesText: (p.castes ?? []).join(', '),
        motherTonguesText: (p.motherTongues ?? ['Tamil']).join(', '),
        educationsText: (p.educations ?? []).join(', '),
        occupationsText: (p.occupations ?? []).join(', '),
        minAnnualIncomeInr: p.minAnnualIncomeInr ?? 0,
        locationsText: (p.locations ?? []).join(', '),
        doshamPreference: p.doshamPreference ?? 'ANY',
      });
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPreferences();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const splitCsv = (val: string) =>
    val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const onSubmit = form.handleSubmit(async (vals) => {
    try {
      await api.patch('/preferences/me', {
        ageRange: { min: vals.ageMin, max: vals.ageMax },
        heightRangeCm: { min: vals.heightMin, max: vals.heightMax },
        maritalStatuses: [vals.maritalStatus],
        religions: splitCsv(vals.religionsText),
        castes: splitCsv(vals.castesText),
        motherTongues: splitCsv(vals.motherTonguesText),
        educations: splitCsv(vals.educationsText),
        occupations: splitCsv(vals.occupationsText),
        minAnnualIncomeInr: vals.minAnnualIncomeInr,
        locations: splitCsv(vals.locationsText),
        doshamPreference: vals.doshamPreference,
      });
      setToast({ type: 'success', text: t('dash.preferences.saved') });
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    }
  });

  if (loading) return <LoadingSkeleton count={2} />;
  if (error) return <ErrorState onRetry={() => void loadPreferences()} />;

  return (
    <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-6 sm:p-8 shadow-sm space-y-6">
      <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
        {t('dash.nav.preferences')}
      </h1>

      <form onSubmit={onSubmit} className="space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <Input
            label={t('reg.prefAgeMin')}
            type="number"
            error={form.formState.errors.ageMin?.message}
            {...form.register('ageMin')}
          />
          <Input
            label={t('reg.prefAgeMax')}
            type="number"
            error={form.formState.errors.ageMax?.message}
            {...form.register('ageMax')}
          />
          <Input
            label={t('reg.prefHeightMin')}
            type="number"
            error={form.formState.errors.heightMin?.message}
            {...form.register('heightMin')}
          />
          <Input
            label={t('reg.prefHeightMax')}
            type="number"
            error={form.formState.errors.heightMax?.message}
            {...form.register('heightMax')}
          />
          <Select
            label={t('reg.maritalStatus')}
            options={[
              { value: 'NEVER_MARRIED', label: t('reg.neverMarried') },
              { value: 'DIVORCED', label: t('reg.divorced') },
              { value: 'WIDOWED', label: t('reg.widowed') },
              { value: 'AWAITING_DIVORCE', label: t('reg.awaitingDivorce') },
            ]}
            {...form.register('maritalStatus')}
          />
          <Select
            label={t('reg.prefDosham')}
            options={[
              { value: 'ANY', label: t('reg.doshamAny') },
              { value: 'NO', label: t('reg.doshamNo') },
              { value: 'YES', label: t('reg.doshamYes') },
            ]}
            {...form.register('doshamPreference')}
          />
          <Input label={t('reg.prefReligions')} {...form.register('religionsText')} />
          <Input label={t('reg.prefCastes')} {...form.register('castesText')} />
          <Input label={t('reg.prefMotherTongues')} {...form.register('motherTonguesText')} />
          <Input label={t('reg.prefEducations')} {...form.register('educationsText')} />
          <Input label={t('reg.prefOccupations')} {...form.register('occupationsText')} />
          <Input
            label={t('reg.prefMinIncome')}
            type="number"
            {...form.register('minAnnualIncomeInr')}
          />
          <Input label={t('reg.prefLocations')} {...form.register('locationsText')} />
        </div>

        <div className="flex justify-end">
          <Button type="submit" isLoading={form.formState.isSubmitting} size="lg">
            {t('dash.saveChanges')}
          </Button>
        </div>
      </form>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
