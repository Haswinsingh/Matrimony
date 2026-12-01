import { Crown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassBadge, GlassPanel } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { api } from '../../services/api';

interface CurrentMembership {
  tier: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
}

interface MembershipHistoryItem {
  id: string;
  tier: string;
  status: string;
  startDate: string;
  endDate: string | null;
}

export function MembershipDashboardPage() {
  const { t } = useTranslation();
  const [current, setCurrent] = useState<CurrentMembership | null>(null);
  const [history, setHistory] = useState<MembershipHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(false);
    try {
      const [curRes, histRes] = await Promise.all([
        api.get('/memberships/current'),
        api.get('/memberships/history'),
      ]);
      setCurrent(curRes.data.data);
      setHistory(histRes.data.data ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  if (loading) return <LoadingSkeleton count={2} />;
  if (error || !current) return <ErrorState onRetry={() => void loadData()} />;

  return (
    <div className="space-y-6">
      <div className="glass-brand text-white rounded-[28px] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-[#D9A441]/25 blur-3xl pointer-events-none"
        />
        <div className="space-y-1.5 relative z-10">
          <div className="flex items-center gap-2 text-[#F4D078]">
            <Crown className="w-5 h-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              {t('dash.overview.membership')}
            </span>
          </div>
          <h1 className="text-3xl font-serif font-bold">{current.tier}</h1>
          <p className="text-xs sm:text-sm text-white/80">
            {current.endDate
              ? `${t('payments.expiresOn')}: ${new Date(current.endDate).toLocaleDateString()}`
              : t('payments.noExpiry')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 relative z-10">
          {current.tier !== 'FREE' && (
            <Link to={`/checkout?tier=${current.tier}&action=RENEWAL`}>
              <Button variant="secondary" size="sm">
                {t('payments.renew')}
              </Button>
            </Link>
          )}
          <Link to="/plans">
            <Button
              variant="outline"
              size="sm"
              className="!bg-white/10 !border-white/40 !text-white hover:!bg-white/20"
            >
              {t('payments.upgradePlan')}
            </Button>
          </Link>
        </div>
      </div>

      <GlassPanel className="p-6 space-y-4">
        <h2 className="text-lg font-serif font-bold text-[#8B2452]">
          {t('payments.membershipHistory')}
        </h2>
        {history.length === 0 ? (
          <p className="text-sm text-[#77717D]">{t('common.emptyTitle')}</p>
        ) : (
          <div className="divide-y divide-white/60 text-sm">
            {history.map((h) => (
              <div key={h.id} className="py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#8B2452]">{h.tier}</span>
                  <GlassBadge tone={h.status === 'ACTIVE' ? 'success' : 'neutral'}>
                    {h.status}
                  </GlassBadge>
                </div>
                <span className="text-xs text-[#77717D]">
                  {new Date(h.startDate).toLocaleDateString()}
                  {h.endDate ? ` → ${new Date(h.endDate).toLocaleDateString()}` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </GlassPanel>
    </div>
  );
}
