import { Crown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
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
      <div className="bg-gradient-to-r from-[#6B1D2F] to-[#4E1220] text-white rounded-2xl p-6 sm:p-8 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#D4AF37]">
            <Crown className="w-5 h-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              {t('dash.overview.membership')}
            </span>
          </div>
          <h1 className="text-2xl font-serif font-bold">{current.tier}</h1>
          <p className="text-xs text-white/80">
            {current.endDate
              ? `${t('payments.expiresOn')}: ${new Date(current.endDate).toLocaleDateString()}`
              : t('payments.noExpiry')}
          </p>
        </div>

        <div className="flex gap-2">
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
              className="border-white/40 text-white hover:bg-white/10"
            >
              {t('payments.upgradePlan')}
            </Button>
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-serif font-bold text-[#6B1D2F]">
          {t('payments.membershipHistory')}
        </h2>
        {history.length === 0 ? (
          <p className="text-sm text-stone-500">{t('common.emptyTitle')}</p>
        ) : (
          <div className="divide-y divide-stone-100 text-sm">
            {history.map((h) => (
              <div key={h.id} className="py-3 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#6B1D2F]">{h.tier}</span>{' '}
                  <span className="text-xs text-stone-500">({h.status})</span>
                </div>
                <span className="text-xs text-stone-500">
                  {new Date(h.startDate).toLocaleDateString()}
                  {h.endDate ? ` → ${new Date(h.endDate).toLocaleDateString()}` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
