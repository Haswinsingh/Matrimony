import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { ArrowLeft, Calculator, Info, RefreshCw } from 'lucide-react';
import type {
  HoroscopeCompatibilityReport,
  HoroscopeHouse,
  MemberDiscoveryProfile,
} from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState, SampleDataBanner } from '@/components/ui/StateBlocks';
import { PoruthamReportCard } from '@/components/horoscope/PoruthamReportCard';
import {
  SouthIndianChart,
  createEmptyHoroscopeHouses,
} from '@/components/horoscope/SouthIndianChart';

interface RulesStatusResponse {
  ruleSetVersion: string;
  versionNumber: number;
  minimumPassCount: number;
  configuredCount: number;
  totalRules: number;
  disclaimerEn: string;
  disclaimerTa: string;
  rules: Array<{
    key: string;
    nameEn: string;
    nameTa: string;
    enabled: boolean;
    configured: boolean;
    source: string | null;
    version: string | null;
  }>;
}

interface PeerHoroscopeSummary {
  rasiChart: HoroscopeHouse[];
  navamsamChart: HoroscopeHouse[];
  rasi: string;
  nakshatra: string;
  lagnam: string;
}

export const HoroscopeCompatibilityPage: React.FC = () => {
  const { targetUid: routeTargetUid } = useParams<{ targetUid: string }>();
  const navigate = useNavigate();
  const { lang, t } = useI18n();
  const { isFirebaseConfigured, role } = useAuth();

  const [selectedUid, setSelectedUid] = useState(routeTargetUid ?? '');
  const [candidates, setCandidates] = useState<MemberDiscoveryProfile[]>([]);
  const [rulesStatus, setRulesStatus] = useState<RulesStatusResponse | null>(null);
  const [report, setReport] = useState<HoroscopeCompatibilityReport | null>(null);
  const [peerCharts, setPeerCharts] = useState<PeerHoroscopeSummary | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [calculating, setCalculating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (routeTargetUid) setSelectedUid(routeTargetUid);
  }, [routeTargetUid]);

  useEffect(() => {
    if (!isFirebaseConfigured || !functions) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const lookingFor = role === 'BRIDE' ? 'GROOM' : 'BRIDE';
        const rulesFn = httpsCallable<unknown, RulesStatusResponse>(
          functions,
          'getHoroscopeRulesStatus'
        );
        const searchFn = httpsCallable<unknown, { items: MemberDiscoveryProfile[] }>(
          functions,
          'searchProfiles'
        );
        const [rulesRes, searchRes] = await Promise.all([
          rulesFn({}),
          searchFn({ lookingFor, limit: 20 }),
        ]);
        setRulesStatus(rulesRes.data);
        setCandidates(searchRes.data.items);
      } catch (err) {
        setErrorMsg(mapFirebaseAuthError(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [isFirebaseConfigured, role]);

  const loadPeerReport = useCallback(
    async (uid: string, forceRecalculate: boolean) => {
      if (!isFirebaseConfigured || !functions || !uid) return;
      setCalculating(true);
      setErrorMsg(null);
      try {
        const reportFn = httpsCallable<unknown, HoroscopeCompatibilityReport>(
          functions,
          forceRecalculate ? 'calculateHoroscopeCompatibility' : 'getHoroscopeCompatibility'
        );
        const profileFn = httpsCallable<unknown, { horoscopeSummary: PeerHoroscopeSummary | null }>(
          functions,
          'getProfileForMember'
        );
        const [repRes, profRes] = await Promise.all([
          reportFn({ targetUid: uid }),
          profileFn({ targetUid: uid }).catch(() => ({ data: { horoscopeSummary: null } })),
        ]);
        setReport(repRes.data);
        setPeerCharts(profRes.data.horoscopeSummary);
      } catch (err) {
        setErrorMsg(mapFirebaseAuthError(err));
        setReport(null);
      } finally {
        setCalculating(false);
      }
    },
    [isFirebaseConfigured]
  );

  useEffect(() => {
    if (routeTargetUid && isFirebaseConfigured) {
      void loadPeerReport(routeTargetUid, false);
    }
  }, [routeTargetUid, isFirebaseConfigured, loadPeerReport]);

  if (loading) return <LoadingState label="Loading Porutham rules & match directory..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/member/search" className="inline-flex items-center gap-1 text-xs text-maroon-700 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" />
            {t.common.back}
          </Link>
          <h1 className="mt-1 font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
            {t.horoscope.compatibilityTitle}
          </h1>
          <p className="text-sm text-charcoal-muted dark:text-stone-400">
            {t.horoscope.compatibilitySubtitle}
          </p>
        </div>
        <Link to="/member/horoscope">
          <Button size="sm" variant="outline">
            {t.member.horoscopeDetails}
          </Button>
        </Link>
      </div>

      {!isFirebaseConfigured && (
        <SampleDataBanner message="Firebase backend is not configured. Porutham evaluation requires live authenticated Cloud Functions and admin-configured appSettings/horoscopeRules." />
      )}

      {/* Rule Configuration Status Banner */}
      {rulesStatus && (
        <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <Info className="h-4 w-4 text-maroon-700 dark:text-gold-300 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                {t.horoscope.ruleConfigStatus}: {rulesStatus.configuredCount} / {rulesStatus.totalRules} Porutham rules configured
              </p>
              <p className="text-charcoal-light">
                {t.horoscope.ruleSetVersion}: <code>{rulesStatus.ruleSetVersion}</code> • Min required pass threshold: {rulesStatus.minimumPassCount}
              </p>
            </div>
          </div>
          <Badge variant={rulesStatus.configuredCount === 10 ? 'green' : rulesStatus.configuredCount > 0 ? 'amber' : 'neutral'}>
            {rulesStatus.configuredCount === 0
              ? t.horoscope.statusNotConfigured
              : `${rulesStatus.configuredCount}/10 Active`}
          </Badge>
        </Card>
      )}

      {/* Member Selection Bar */}
      {isFirebaseConfigured && (
        <Card className="p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1 space-y-1">
              <label className="block text-xs font-medium text-charcoal dark:text-stone-300">
                Select Approved Member Profile
              </label>
              <select
                value={selectedUid}
                onChange={(e) => {
                  const next = e.target.value;
                  setSelectedUid(next);
                  if (next) navigate(`/member/horoscope-match/${next}`);
                }}
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
              >
                <option value="">-- Choose a member profile --</option>
                {candidates.map((c) => (
                  <option key={c.uid} value={c.uid}>
                    {c.matrimonyId ?? c.uid} — {c.fullName} ({c.rasi} / {c.nakshatra})
                  </option>
                ))}
              </select>
            </div>
            <Button
              type="button"
              disabled={!selectedUid}
              loading={calculating}
              onClick={() => void loadPeerReport(selectedUid, true)}
              leftIcon={report ? <RefreshCw className="h-4 w-4" /> : <Calculator className="h-4 w-4" />}
            >
              {report ? t.horoscope.recalculateBtn : t.horoscope.calculateBtn}
            </Button>
          </div>
        </Card>
      )}

      {errorMsg && <ErrorState message={errorMsg} />}

      {calculating ? (
        <LoadingState label="Evaluating 10 Porutham compatibility rules..." />
      ) : report ? (
        <div className="space-y-6">
          <PoruthamReportCard report={report} />

          {peerCharts && (peerCharts.rasiChart.length === 12 || peerCharts.navamsamChart.length === 12) && (
            <div className="space-y-3">
              <h3 className="font-serif text-lg font-semibold text-maroon-700 dark:text-gold-300">
                {lang === 'ta' ? 'பங்குதாரரின் தென்னிந்திய கட்டங்கள்' : 'Partner South Indian Charts'}
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-4">
                  <SouthIndianChart
                    title={t.horoscope.rasiChartTitle}
                    subtitle={`${peerCharts.rasi} • ${peerCharts.nakshatra}`}
                    houses={
                      peerCharts.rasiChart.length === 12
                        ? peerCharts.rasiChart
                        : createEmptyHoroscopeHouses()
                    }
                  />
                </Card>
                <Card className="p-4">
                  <SouthIndianChart
                    title={t.horoscope.navamsamChartTitle}
                    subtitle={`Lagnam: ${peerCharts.lagnam}`}
                    houses={
                      peerCharts.navamsamChart.length === 12
                        ? peerCharts.navamsamChart
                        : createEmptyHoroscopeHouses()
                    }
                  />
                </Card>
              </div>
            </div>
          )}
        </div>
      ) : (
        <EmptyState
          title="Select a member to inspect Porutham compatibility"
          description="Only active, approved profiles whose privacy consent permits compatibility checks can be evaluated."
        />
      )}
    </div>
  );
};
