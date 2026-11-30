import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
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

export function ReceivedInterestsPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<InterestEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const loadReceived = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/interests/received');
      setItems(res.data.data ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReceived();
  }, []);

  const handleRespond = async (id: string, decision: 'ACCEPTED' | 'REJECTED') => {
    try {
      await api.patch(`/interests/${id}/respond`, { decision });
      setToast({
        type: 'success',
        text:
          decision === 'ACCEPTED'
            ? t('discovery.interestAccepted')
            : t('discovery.interestRejected'),
      });
      await loadReceived();
    } catch {
      setToast({ type: 'error', text: t('common.errorDescription') });
    }
  };

  if (loading) return <LoadingSkeleton count={2} />;
  if (error) return <ErrorState onRetry={() => void loadReceived()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
          {t('discovery.receivedInterests')}
        </h1>
        <Link to="/dashboard/interests">
          <Button variant="outline" size="sm">
            {t('discovery.sentInterests')}
          </Button>
        </Link>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title={t('discovery.receivedInterests')}
          description={t('dash.emptySections.interestsDesc')}
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-[#D4AF37]/30 p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm"
            >
              <div>
                <p className="text-xs font-semibold text-[#6B1D2F]">
                  {item.profile?.matrimonyId ?? item.otherUserId} • {item.status}
                </p>
                <p className="font-serif font-bold text-base">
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
                  <>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => void handleRespond(item.id, 'ACCEPTED')}
                    >
                      {t('discovery.accept')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleRespond(item.id, 'REJECTED')}
                    >
                      {t('discovery.reject')}
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
