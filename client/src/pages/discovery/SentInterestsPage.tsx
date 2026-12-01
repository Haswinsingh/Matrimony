import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassBadge, GlassCard } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { api } from '../../services/api';
import type { MemberSummaryItem } from './SearchResultsPage';

interface InterestEntry {
  id: string;
  status: string;
  otherUserId: string;
  profile: MemberSummaryItem | null;
}

export function SentInterestsPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<InterestEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const loadSent = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/interests/sent');
      setItems(res.data.data ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSent();
  }, []);

  const handleWithdraw = async (id: string) => {
    try {
      await api.patch(`/interests/${id}/withdraw`);
      setToast({ type: 'success', text: t('discovery.interestWithdrawn') });
      await loadSent();
    } catch {
      setToast({ type: 'error', text: t('common.errorDescription') });
    }
  };

  if (loading) return <LoadingSkeleton count={2} />;
  if (error) return <ErrorState onRetry={() => void loadSent()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
          {t('discovery.sentInterests')}
        </h1>
        <Link to="/dashboard/interests/received">
          <Button variant="outline" size="sm">
            {t('discovery.receivedInterests')}
          </Button>
        </Link>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title={t('discovery.sentInterests')}
          description={t('dash.emptySections.interestsDesc')}
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <GlassCard
              key={item.id}
              hover
              className="p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#8B2452]">
                    {item.profile?.matrimonyId ?? item.otherUserId}
                  </span>
                  <GlassBadge tone={item.status === 'ACCEPTED' ? 'success' : 'brand'}>
                    {item.status}
                  </GlassBadge>
                </div>
                <p className="font-serif font-bold text-lg text-[#25212A]">
                  {item.profile?.fullName ?? 'Member'}
                </p>
              </div>
              <div className="flex gap-2">
                {item.profile && (
                  <Link to={`/dashboard/profile/${item.profile.id}`}>
                    <Button variant="outline" size="sm">
                      {t('discovery.viewProfile')}
                    </Button>
                  </Link>
                )}
                {item.status === 'PENDING' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleWithdraw(item.id)}
                  >
                    {t('discovery.withdraw')}
                  </Button>
                )}
              </div>
            </GlassCard>
          ))}
        </div>
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
