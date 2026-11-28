import React from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, Lock, Settings2, XCircle } from 'lucide-react';
import type {
  CompatibilityOverallStatus,
  HoroscopeCompatibilityReport,
  PoruthamRuleStatus,
} from '@shared/types/domain';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

interface PoruthamReportCardProps {
  report: HoroscopeCompatibilityReport;
}

function overallBadgeVariant(status: CompatibilityOverallStatus) {
  switch (status) {
    case 'MATCHED':
      return 'green' as const;
    case 'NOT_COMPATIBLE':
      return 'red' as const;
    case 'PARTIAL_MATCH':
    case 'INSUFFICIENT_DATA':
      return 'amber' as const;
    default:
      return 'neutral' as const;
  }
}

function overallStatusLabel(status: CompatibilityOverallStatus, lang: 'en' | 'ta') {
  const labels: Record<CompatibilityOverallStatus, { en: string; ta: string }> = {
    MATCHED: { en: 'Matched (Configured Rules)', ta: 'பொருத்தம் (கட்டமைக்கப்பட்ட விதிகள்)' },
    PARTIAL_MATCH: { en: 'Partial Configuration / Match', ta: 'பகுதி கட்டமைப்பு / பொருத்தம்' },
    NOT_COMPATIBLE: { en: 'Not Recommended by Configured Rules', ta: 'கட்டமைக்கப்பட்ட விதிகளின்படி பொருந்தவில்லை' },
    INSUFFICIENT_DATA: { en: 'Indeterminate / Insufficient Data', ta: 'தீர்மானிக்க இயலாது / போதிய விவரம் இல்லை' },
    NOT_CONFIGURED: { en: 'Rules Not Configured', ta: 'விதிகள் கட்டமைக்கப்படவில்லை' },
  };
  return labels[status]?.[lang] ?? status;
}

export const PoruthamReportCard: React.FC<PoruthamReportCardProps> = ({ report }) => {
  const { lang, t } = useI18n();

  const renderStatusBadge = (status: PoruthamRuleStatus) => {
    switch (status) {
      case 'PASS':
        return (
          <Badge variant="green">
            <CheckCircle2 className="h-3 w-3" />
            {t.horoscope.statusPass}
          </Badge>
        );
      case 'FAIL':
        return (
          <Badge variant="red">
            <XCircle className="h-3 w-3" />
            {t.horoscope.statusFail}
          </Badge>
        );
      case 'INDETERMINATE':
        return (
          <Badge variant="amber">
            <HelpCircle className="h-3 w-3" />
            {t.horoscope.statusIndeterminate}
          </Badge>
        );
      default:
        return (
          <Badge variant="neutral">
            <Settings2 className="h-3 w-3" />
            {t.horoscope.statusNotConfigured}
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <Card goldAccent className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300">
              {t.horoscope.compatibilityTitle}
            </h2>
            <p className="text-xs text-charcoal-light dark:text-stone-400 mt-1">
              {t.horoscope.ruleSetVersion}: <code>{report.ruleSetVersion}</code> •{' '}
              {t.horoscope.calculatedAt}: {new Date(report.calculatedAt).toLocaleString()}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={overallBadgeVariant(report.overallStatus)}>
              {overallStatusLabel(report.overallStatus, lang)}
            </Badge>
            {report.isStaleRuleVersion && (
              <Badge variant="amber">
                {lang === 'ta' ? 'புதிய விதிப் பதிப்பு உள்ளது' : 'Rule Set Updated'}
              </Badge>
            )}
          </div>
        </div>

        {/* Member Non-PII Horoscope Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-4 bg-warm-cream/40 dark:bg-stone-900/60 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-maroon-700 dark:text-gold-300">
                {lang === 'ta' ? 'மணமகள் / முதல் வரன்' : 'Bride / Member A'}
              </span>
              <Badge variant="maroon">{report.brideMatrimonyId ?? 'Member'}</Badge>
            </div>
            <p className="text-sm font-semibold">{report.brideSummary.fullName}</p>
            <p>
              <strong>{t.horoscope.rasiLabel}:</strong> {report.brideSummary.rasi} •{' '}
              <strong>{t.horoscope.nakshatraLabel}:</strong> {report.brideSummary.nakshatra}
              {report.brideSummary.pada ? ` (Pada ${report.brideSummary.pada})` : ''}
            </p>
            <p>
              <strong>{t.horoscope.lagnamLabel}:</strong> {report.brideSummary.lagnam} •{' '}
              <strong>{t.horoscope.doshamLabel}:</strong> {report.brideSummary.dosham}
            </p>
          </div>

          <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-4 bg-warm-cream/40 dark:bg-stone-900/60 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-maroon-700 dark:text-gold-300">
                {lang === 'ta' ? 'மணமகன் / இரண்டாம் வரன்' : 'Groom / Member B'}
              </span>
              <Badge variant="maroon">{report.groomMatrimonyId ?? 'Member'}</Badge>
            </div>
            <p className="text-sm font-semibold">{report.groomSummary.fullName}</p>
            <p>
              <strong>{t.horoscope.rasiLabel}:</strong> {report.groomSummary.rasi} •{' '}
              <strong>{t.horoscope.nakshatraLabel}:</strong> {report.groomSummary.nakshatra}
              {report.groomSummary.pada ? ` (Pada ${report.groomSummary.pada})` : ''}
            </p>
            <p>
              <strong>{t.horoscope.lagnamLabel}:</strong> {report.groomSummary.lagnam} •{' '}
              <strong>{t.horoscope.doshamLabel}:</strong> {report.groomSummary.dosham}
            </p>
          </div>
        </div>

        {/* Counts without fabricating scores */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center text-xs">
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-2.5">
            <p className="text-charcoal-light">Configured</p>
            <p className="text-base font-bold">{report.configuredCount} / 10</p>
          </div>
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 p-2.5">
            <p className="text-emerald-700 dark:text-emerald-300">{t.horoscope.statusPass}</p>
            <p className="text-base font-bold text-emerald-700 dark:text-emerald-300">{report.passedCount}</p>
          </div>
          <div className="rounded-xl border border-red-200 dark:border-red-900/50 p-2.5">
            <p className="text-red-700 dark:text-red-300">{t.horoscope.statusFail}</p>
            <p className="text-base font-bold text-red-700 dark:text-red-300">{report.failedCount}</p>
          </div>
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 p-2.5">
            <p className="text-amber-700 dark:text-amber-300">{t.horoscope.statusIndeterminate}</p>
            <p className="text-base font-bold text-amber-700 dark:text-amber-300">{report.indeterminateCount}</p>
          </div>
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-2.5 col-span-2 sm:col-span-1">
            <p className="text-charcoal-light">{t.horoscope.statusNotConfigured}</p>
            <p className="text-base font-bold">{report.unconfiguredCount}</p>
          </div>
        </div>

        {/* Traditional Interpretation ONLY when supported by configured rules */}
        {(report.traditionalInterpretationEn || report.traditionalInterpretationTa) && (
          <div className="rounded-xl border border-gold-300 dark:border-gold-700/40 bg-gold-50/50 dark:bg-gold-900/10 p-3.5 text-xs">
            <strong className="text-maroon-700 dark:text-gold-300">
              {lang === 'ta' ? 'பாரம்பரிய விளக்கம்:' : 'Traditional Rule Summary:'}{' '}
            </strong>
            {lang === 'ta' ? report.traditionalInterpretationTa : report.traditionalInterpretationEn}
          </div>
        )}

        {report.unconfiguredCount > 0 && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{t.horoscope.unconfiguredNotice}</span>
          </div>
        )}
      </Card>

      {/* Desktop Porutham Comparison Table */}
      <Card className="hidden md:block overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-warm-cream dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800">
            <tr>
              <th className="px-4 py-3 font-semibold">#</th>
              <th className="px-4 py-3 font-semibold">Porutham</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Rule Explanation &amp; Interpretation</th>
              <th className="px-4 py-3 font-semibold">Source &amp; Version</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
            {report.results.map((r, idx) => (
              <tr key={r.key} className="hover:bg-warm-cream/30 dark:hover:bg-stone-900/40">
                <td className="px-4 py-3 text-charcoal-light">{idx + 1}</td>
                <td className="px-4 py-3 font-medium">
                  <div>{lang === 'ta' ? r.nameTa : r.nameEn}</div>
                  <div className="text-[11px] text-charcoal-light">
                    {lang === 'ta' ? r.nameEn : r.nameTa}
                  </div>
                </td>
                <td className="px-4 py-3">{renderStatusBadge(r.status)}</td>
                <td className="px-4 py-3 space-y-1 max-w-md">
                  <p>{lang === 'ta' ? r.explanationTa : r.explanationEn}</p>
                  {(lang === 'ta' ? r.traditionalInterpretationTa : r.traditionalInterpretationEn) && (
                    <p className="text-[11px] text-maroon-700 dark:text-gold-300">
                      {lang === 'ta' ? r.traditionalInterpretationTa : r.traditionalInterpretationEn}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-[11px] text-charcoal-light">
                  {r.source ? (
                    <>
                      <div>{r.source}</div>
                      <div>v{r.version ?? '—'}</div>
                    </>
                  ) : (
                    <span>—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Mobile Porutham Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {report.results.map((r, idx) => (
          <Card key={r.key} className="p-4 space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-semibold text-sm">
                  {idx + 1}. {lang === 'ta' ? r.nameTa : r.nameEn}
                </span>
                <p className="text-[11px] text-charcoal-light">{lang === 'ta' ? r.nameEn : r.nameTa}</p>
              </div>
              {renderStatusBadge(r.status)}
            </div>
            <p>{lang === 'ta' ? r.explanationTa : r.explanationEn}</p>
            {(lang === 'ta' ? r.traditionalInterpretationTa : r.traditionalInterpretationEn) && (
              <p className="text-[11px] text-maroon-700 dark:text-gold-300">
                {lang === 'ta' ? r.traditionalInterpretationTa : r.traditionalInterpretationEn}
              </p>
            )}
            {r.source && (
              <p className="text-[11px] text-charcoal-light">
                {t.horoscope.sourceLabel}: {r.source} • {t.horoscope.versionLabel}: {r.version}
              </p>
            )}
          </Card>
        ))}
      </div>

      {/* Mandatory Privacy & Informational Disclaimer */}
      <div className="flex items-start gap-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-warm-cream/40 dark:bg-stone-900 p-3.5 text-xs text-charcoal-muted dark:text-stone-400">
        <Lock className="h-4 w-4 shrink-0 mt-0.5 text-maroon-700 dark:text-gold-400" />
        <div className="space-y-1">
          <p>{lang === 'ta' ? report.disclaimerTa : report.disclaimerEn}</p>
          <p className="text-[11px] text-charcoal-light">
            Private birth date, exact birth time, birthplace, and Jathagam storage paths are strictly excluded from compatibility reports.
          </p>
        </div>
      </div>
    </div>
  );
};
