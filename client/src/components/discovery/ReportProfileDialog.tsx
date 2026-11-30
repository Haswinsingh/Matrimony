import { AxiosError } from 'axios';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import { api } from '../../services/api';

interface ReportProfileDialogProps {
  isOpen: boolean;
  reportedUserId: string;
  onClose: () => void;
  onReported: (message: string) => void;
}

export function ReportProfileDialog({
  isOpen,
  reportedUserId,
  onClose,
  onReported,
}: ReportProfileDialogProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('FAKE_PROFILE');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.post('/reports', {
        reportedUserId,
        reason,
        details: details.trim() || undefined,
      });
      onReported(res.data.message);
      onClose();
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setError(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
    >
      <div className="bg-white rounded-2xl border border-[#D4AF37]/40 max-w-md w-full p-6 shadow-xl space-y-4">
        <h3 className="text-lg font-serif font-bold text-[#6B1D2F]">
          {t('discovery.reportTitle')}
        </h3>
        {error && (
          <p role="alert" className="text-xs text-red-600">
            {error}
          </p>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select
            label={t('discovery.reportReason')}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            options={[
              { value: 'FAKE_PROFILE', label: t('discovery.reasons.FAKE_PROFILE') },
              { value: 'INAPPROPRIATE_CONTENT', label: t('discovery.reasons.INAPPROPRIATE_CONTENT') },
              { value: 'HARASSMENT', label: t('discovery.reasons.HARASSMENT') },
              { value: 'SCAM_OR_SOLICITATION', label: t('discovery.reasons.SCAM_OR_SOLICITATION') },
              { value: 'OTHER', label: t('discovery.reasons.OTHER') },
            ]}
          />
          <div className="space-y-1">
            <label className="block text-sm font-medium text-[#221F1F]">
              {t('discovery.reportDetails')}
            </label>
            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-stone-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              {t('dash.cancel')}
            </Button>
            <Button type="submit" size="sm" isLoading={submitting}>
              {t('discovery.submitReport')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
