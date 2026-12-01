import { Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassCard, GlassPanel } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { api } from '../../services/api';
import type { MemberSummaryItem } from './SearchResultsPage';

interface MatchItem {
  profile: MemberSummaryItem;
  match: {
    matchPercentage: number;
    matchedCriteria: string[];
    differingCriteria: string[];
    methodologyNote: string;
  };
}

export function RecommendedMatchesPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<MatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadMatches = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/matches');
      setItems(res.data.data ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMatches();
  }, []);

  if (loading) return <LoadingSkeleton count={4} />;
  if (error) return <ErrorState onRetry={() => void loadMatches()} />;

  return (
    <div className="space-y-6">
      <GlassPanel className="p-6">
        <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
          {t('discovery.matchesTitle')}
        </h1>
        <p className="text-sm text-[#77717D] mt-1">{t('discovery.matchesSubtitle')}</p>
      </GlassPanel>

      {items.length === 0 ? (
        <EmptyState
          title={t('discovery.noResultsTitle')}
          description={t('discovery.noResultsDesc')}
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {items.map(({ profile, match }) => (
            <GlassCard key={profile.id} hover className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-[#8B2452]">
                    {profile.matrimonyId}
                  </span>
                  <h2 className="text-xl font-serif font-bold text-[#25212A]">
                    {profile.fullName} • {profile.age} {t('common.yrs')}
                  </h2>
                  <p className="text-xs text-[#77717D] mt-0.5">
                    {profile.education} • {profile.occupation} • {profile.currentLocation?.city}
                  </p>
                </div>

                <div className="px-3.5 py-2 rounded-2xl glass-brand text-white text-center shrink-0">
                  <div className="flex items-center justify-center gap-1 text-sm font-bold text-[#F4D078]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{match.matchPercentage}%</span>
                  </div>
                  <span className="text-[10px] uppercase tracking-wider text-white/85">
                    {t('discovery.matchScore')}
                  </span>
                </div>
              </div>

              <div className="text-xs space-y-2 p-3.5 rounded-2xl glass-subtle">
                {match.matchedCriteria.length > 0 && (
                  <p className="text-emerald-800">
                    <span className="font-semibold">{t('discovery.matchedFactors')}:</span>{' '}
                    {match.matchedCriteria.join(', ')}
                  </p>
                )}
                {match.differingCriteria.length > 0 && (
                  <p className="text-amber-800">
                    <span className="font-semibold">{t('discovery.differingFactors')}:</span>{' '}
                    {match.differingCriteria.join(', ')}
                  </p>
                )}
              </div>

              <Link to={`/dashboard/profile/${profile.id}`} className="block">
                <Button variant="outline" size="sm" className="w-full">
                  {t('discovery.viewProfile')}
                </Button>
              </Link>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
