import { Trash2 } from 'lucide-react';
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

interface ShortlistEntry {
  id: string;
  targetUserId: string;
  profile: MemberSummaryItem;
}

export function ShortlistedProfilesPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<ShortlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const loadShortlists = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/shortlists');
      setItems(res.data.data ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadShortlists();
  }, []);

  const handleRemove = async (targetUserId: string) => {
    try {
      await api.delete(`/shortlists/${targetUserId}`);
      setItems((prev) => prev.filter((i) => i.targetUserId !== targetUserId));
      setToast({ type: 'success', text: t('discovery.shortlistRemoved') });
    } catch {
      setToast({ type: 'error', text: t('common.errorDescription') });
    }
  };

  if (loading) return <LoadingSkeleton count={3} />;
  if (error) return <ErrorState onRetry={() => void loadShortlists()} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
        {t('dash.nav.shortlists')}
      </h1>

      {items.length === 0 ? (
        <EmptyState
          title={t('dash.nav.shortlists')}
          description={t('dash.emptySections.shortlistsDesc')}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-[#D4AF37]/30 p-5 space-y-3 shadow-sm"
            >
              <span className="text-xs font-semibold text-[#6B1D2F]">
                {item.profile.matrimonyId}
              </span>
              <h2 className="font-serif font-bold text-lg">
                {item.profile.fullName} • {item.profile.age} {t('common.yrs')}
              </h2>
              <p className="text-xs text-[#221F1F]/70">
                {item.profile.occupation} • {item.profile.currentLocation?.city}
              </p>
              <div className="flex gap-2 pt-1">
                <Link to={`/dashboard/profile/${item.profile.id}`} className="flex-1">
                  <Button variant="outline" size="sm" className="w-full">
                    {t('discovery.viewProfile')}
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleRemove(item.targetUserId)}
                >
                  <Trash2 className="w-4 h-4 text-red-600" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
