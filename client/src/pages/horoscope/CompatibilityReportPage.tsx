import { AxiosError } from 'axios';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import {
  HoroscopeComparison,
  type CompatibilityReportData,
} from '../../components/horoscope/HoroscopeComparison';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { api } from '../../services/api';

export function CompatibilityReportPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const [report, setReport] = useState<CompatibilityReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadReport = async () => {
    if (!id) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await api.get<{ data: CompatibilityReportData }>(
        `/horoscope/compatibility/${encodeURIComponent(id)}`,
      );
      setReport(res.data.data);
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setErrorMessage(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) return <LoadingSkeleton count={2} />;
  if (errorMessage || !report) {
    return (
      <ErrorState
        description={errorMessage ?? undefined}
        onRetry={() => void loadReport()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-6 shadow-sm">
        <p className="text-xs font-semibold text-[#6B1D2F]">{report.target.matrimonyId}</p>
        <h1 className="text-2xl font-serif font-bold text-[#221F1F]">
          {t('horoscope.compatibilityReportFor', { name: report.target.fullName })}
        </h1>
      </div>

      <HoroscopeComparison report={report} />
    </div>
  );
}
