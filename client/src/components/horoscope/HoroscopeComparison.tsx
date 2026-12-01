import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GlassCard, GlassPanel } from '../ui/Glass';

export interface CompatibilityReportData {
  target: {
    userId: string;
    matrimonyId: string;
    fullName: string;
    gender: 'MALE' | 'FEMALE';
  };
  brideHoroscope: {
    rasi: string;
    nakshatra: string;
    lagnam?: string;
    dosham: string;
  } | null;
  groomHoroscope: {
    rasi: string;
    nakshatra: string;
    lagnam?: string;
    dosham: string;
  } | null;
  porutham: {
    status: 'AVAILABLE' | 'UNAVAILABLE';
    compatibleCount: number;
    totalEvaluated: number;
    missingInformation: string[];
    results: Array<{
      key: string;
      name: string;
      compatible: boolean | null;
      rating: 'COMPATIBLE' | 'INCOMPATIBLE' | 'UNAVAILABLE';
      explanation: string;
      methodology: string;
    }>;
    compatibleCriteria: string[];
    incompatibleCriteria: string[];
    summary: string;
    disclaimer: string;
  };
}

export function HoroscopeComparison({ report }: { report: CompatibilityReportData }) {
  const { t } = useTranslation();
  const { brideHoroscope, groomHoroscope, porutham } = report;

  return (
    <div className="space-y-6">
      {/* Side-by-side Bride & Groom summary */}
      <div className="grid sm:grid-cols-2 gap-4">
        <GlassCard className="p-5 sm:p-6 space-y-2">
          <h2 className="font-serif text-lg font-bold text-[#8B2452]">
            {t('horoscope.brideHoroscope')}
          </h2>
          {brideHoroscope ? (
            <div className="text-sm space-y-1 text-[#25212A]">
              <p>
                <strong>{t('horoscope.rasi')}:</strong>{' '}
                {t(`horoscope.rasis.${brideHoroscope.rasi}`)}
              </p>
              <p>
                <strong>{t('horoscope.nakshatra')}:</strong>{' '}
                {t(`horoscope.nakshatras.${brideHoroscope.nakshatra}`)}
              </p>
              <p>
                <strong>{t('horoscope.dosham')}:</strong>{' '}
                {t(`horoscope.doshams.${brideHoroscope.dosham}`)}
              </p>
            </div>
          ) : (
            <p className="text-sm text-amber-700">{t('horoscope.missingHoroscope')}</p>
          )}
        </GlassCard>

        <GlassCard className="p-5 sm:p-6 space-y-2">
          <h2 className="font-serif text-lg font-bold text-[#8B2452]">
            {t('horoscope.groomHoroscope')}
          </h2>
          {groomHoroscope ? (
            <div className="text-sm space-y-1 text-[#25212A]">
              <p>
                <strong>{t('horoscope.rasi')}:</strong>{' '}
                {t(`horoscope.rasis.${groomHoroscope.rasi}`)}
              </p>
              <p>
                <strong>{t('horoscope.nakshatra')}:</strong>{' '}
                {t(`horoscope.nakshatras.${groomHoroscope.nakshatra}`)}
              </p>
              <p>
                <strong>{t('horoscope.dosham')}:</strong>{' '}
                {t(`horoscope.doshams.${groomHoroscope.dosham}`)}
              </p>
            </div>
          ) : (
            <p className="text-sm text-amber-700">{t('horoscope.missingHoroscope')}</p>
          )}
        </GlassCard>
      </div>

      {/* Overall Summary */}
      {porutham.status === 'UNAVAILABLE' ? (
        <div className="bg-amber-50/90 backdrop-blur-md border border-amber-200 rounded-[24px] p-6 space-y-2">
          <div className="flex items-center gap-2 font-serif font-bold text-amber-900">
            <AlertTriangle className="w-5 h-5" />
            <span>{t('horoscope.unavailableTitle')}</span>
          </div>
          <p className="text-sm text-amber-800">{porutham.summary}</p>
          <ul className="list-disc pl-5 text-xs text-amber-800">
            {porutham.missingInformation.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      ) : (
        <GlassPanel className="p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-serif font-bold text-[#8B2452]">
                {t('horoscope.poruthamSummary')}
              </h2>
              <p className="text-sm text-[#77717D]">{porutham.summary}</p>
            </div>
            <div className="px-4 py-2 rounded-2xl glass-brand text-white font-bold text-lg">
              {porutham.compatibleCount} / {porutham.totalEvaluated}
            </div>
          </div>

          <div className="space-y-3">
            {porutham.results.map((rule) => (
              <div
                key={rule.key}
                className="p-4 rounded-2xl glass-subtle space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif font-bold text-[#25212A]">{rule.name}</span>
                  {rule.compatible ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" /> {t('horoscope.compatible')}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                      <XCircle className="w-4 h-4" /> {t('horoscope.incompatible')}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#25212A]/85">{rule.explanation}</p>
                <p className="text-[11px] text-[#77717D]">{rule.methodology}</p>
              </div>
            ))}
          </div>
        </GlassPanel>
      )}

      <div className="p-4 rounded-2xl glass-subtle flex items-start gap-2.5 text-xs text-[#77717D]">
        <Info className="w-4 h-4 text-[#8B2452] shrink-0 mt-0.5" />
        <p>{porutham.disclaimer}</p>
      </div>
    </div>
  );
}
