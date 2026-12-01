import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassCard } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { api } from '../../services/api';
import type { MemberSummaryItem } from './SearchResultsPage';

interface BlockedEntry {
  id: string;
  blockedUserId: string;
  profile: MemberSummaryItem | null;
}

export function BlockedProfilesPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<BlockedEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const loadBlocks = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/blocks');
      setItems(res.data.data ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBlocks();
  }, []);

  const handleUnblock = async (blockedUserId: string) => {
    try {
      await api.delete(`/blocks/${blockedUserId}`);
      setItems((prev) => prev.filter((b) => b.blockedUserId !== blockedUserId));
      setToast({ type: 'success', text: t('discovery.unblocked') });
    } catch {
      setToast({ type: 'error', text: t('common.errorDescription') });
    }
  };

  if (loading) return <LoadingSkeleton count={2} />;
  if (error) return <ErrorState onRetry={() => void loadBlocks()} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
        {t('discovery.blockedProfiles')}
      </h1>

      {items.length === 0 ? (
        <EmptyState
          title={t('discovery.blockedProfiles')}
          description={t('discovery.noBlockedDesc')}
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <GlassCard
              key={item.id}
              className="p-5 flex items-center justify-between gap-4"
            >
              <div>
                <p className="text-xs font-semibold text-[#8B2452]">
                  {item.profile?.matrimonyId ?? item.blockedUserId}
                </p>
                <p className="font-serif font-bold text-lg text-[#25212A]">
                  {item.profile?.fullName ?? 'Member'}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleUnblock(item.blockedUserId)}
              >
                {t('discovery.unblock')}
              </Button>
            </GlassCard>
          ))}
        </div>
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
