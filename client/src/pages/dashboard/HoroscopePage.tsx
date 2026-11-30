import { zodResolver } from '@hookform/resolvers/zod';
import { AxiosError } from 'axios';
import { FileText } from 'lucide-react';
import { useEffect, useState, type ChangeEvent } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Select } from '../../components/ui/Select';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { api } from '../../services/api';
import {
  TAMIL_NAKSHATRAS,
  TAMIL_RASIS,
  step5Schema,
} from '../../validations/registration';

export function HoroscopePage() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [docUrl, setDocUrl] = useState<string | undefined>();
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const form = useForm({
    resolver: zodResolver(step5Schema),
  });

  const loadHoroscope = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/horoscope/me');
      const h = res.data.data;
      if (h) {
        setDocUrl(h.horoscopeDocumentUrl);
        form.reset({
          rasi: h.rasi ?? 'MESHA',
          nakshatra: h.nakshatra ?? 'ASHWINI',
          lagnam: h.lagnam ?? '',
          dosham: h.dosham ?? 'NONE',
          birthDate: h.birthDate ?? '',
          birthTime: h.birthTime ?? '',
          birthPlace: h.birthPlace ?? '',
        });
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHoroscope();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = form.handleSubmit(async (vals) => {
    try {
      await api.patch('/horoscope/me', vals);
      setToast({ type: 'success', text: t('dash.horoscope.saved') });
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    }
  });

  const handleDocUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('document', file);
    setUploading(true);
    try {
      const res = await api.post('/registration/upload-horoscope', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setDocUrl(res.data.data?.horoscopeDetails?.horoscopeDocumentUrl);
      setToast({ type: 'success', text: t('reg.docUploaded') });
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  if (loading) return <LoadingSkeleton count={2} />;
  if (error) return <ErrorState onRetry={() => void loadHoroscope()} />;

  return (
    <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-6 sm:p-8 shadow-sm space-y-6">
      <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
        {t('dash.nav.horoscope')}
      </h1>

      <form onSubmit={onSubmit} className="space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <Select
            label={t('horoscope.rasi')}
            options={TAMIL_RASIS.map((r) => ({
              value: r,
              label: t(`horoscope.rasis.${r}`),
            }))}
            {...form.register('rasi')}
          />
          <Select
            label={t('horoscope.nakshatra')}
            options={TAMIL_NAKSHATRAS.map((n) => ({
              value: n,
              label: t(`horoscope.nakshatras.${n}`),
            }))}
            {...form.register('nakshatra')}
          />
          <Input label={t('horoscope.lagnam')} {...form.register('lagnam')} />
          <Select
            label={t('horoscope.dosham')}
            options={[
              { value: 'NONE', label: t('horoscope.doshams.NONE') },
              { value: 'SEVVAI', label: t('horoscope.doshams.SEVVAI') },
              { value: 'RAHU_KETU', label: t('horoscope.doshams.RAHU_KETU') },
              { value: 'KALASARPA', label: t('horoscope.doshams.KALASARPA') },
              { value: 'OTHER', label: t('horoscope.doshams.OTHER') },
            ]}
            {...form.register('dosham')}
          />
          <Input
            label={t('horoscope.birthDate')}
            type="date"
            error={form.formState.errors.birthDate?.message}
            {...form.register('birthDate')}
          />
          <Input
            label={t('horoscope.birthTime')}
            error={form.formState.errors.birthTime?.message}
            {...form.register('birthTime')}
          />
          <Input
            label={t('horoscope.birthPlace')}
            error={form.formState.errors.birthPlace?.message}
            {...form.register('birthPlace')}
          />
        </div>

        <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/30 space-y-2">
          <label className="block text-sm font-medium text-[#221F1F]">
            {t('horoscope.documentUpload')}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#6B1D2F] text-[#6B1D2F] text-sm font-medium cursor-pointer hover:bg-[#6B1D2F]/5">
              <FileText className="w-4 h-4" />
              <span>{uploading ? t('common.loading') : t('horoscope.chooseFile')}</span>
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => void handleDocUpload(e)}
                className="hidden"
              />
            </label>
            {docUrl && (
              <span className="text-xs text-emerald-700 font-medium">
                {t('horoscope.documentAttached')}
              </span>
            )}
          </div>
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
