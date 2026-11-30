import { Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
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
      <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-6 shadow-sm">
        <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
          {t('discovery.matchesTitle')}
        </h1>
        <p className="text-sm text-[#221F1F]/70 mt-1">{t('discovery.matchesSubtitle')}</p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title={t('discovery.noResultsTitle')}
          description={t('discovery.noResultsDesc')}
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {items.map(({ profile, match }) => (
            <article
              key={profile.id}
              className="bg-white rounded-2xl border border-[#D4AF37]/30 p-5 shadow-sm space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-[#6B1D2F]">
                    {profile.matrimonyId}
                  </span>
                  <h2 className="text-lg font-serif font-bold text-[#221F1F]">
                    {profile.fullName} • {profile.age} {t('common.yrs')}
                  </h2>
                  <p className="text-xs text-[#221F1F]/70">
                    {profile.education} • {profile.occupation} • {profile.currentLocation?.city}
                  </p>
                </div>

                <div className="px-3 py-1.5 rounded-xl bg-[#6B1D2F] text-white text-center shrink-0">
                  <div className="flex items-center gap-1 text-sm font-bold text-[#D4AF37]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{match.matchPercentage}%</span>
                  </div>
                  <span className="text-[10px] uppercase tracking-wider">
                    {t('discovery.matchScore')}
                  </span>
                </div>
              </div>

              <div className="text-xs space-y-1.5">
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
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
