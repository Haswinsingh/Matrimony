import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { api } from '../../services/api';

interface ApprovalRow {
  userId: string;
  matrimonyId: string;
  fullName: string;
  gender: string;
  location: string;
  profileCompletion: number;
}

export function PendingApprovalsPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<ApprovalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadApprovals = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/admin/approvals');
      setItems(res.data.data ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadApprovals();
  }, []);

  if (loading) return <LoadingSkeleton count={3} />;
  if (error) return <ErrorState onRetry={() => void loadApprovals()} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
        {t('admin.nav.approvals')}
      </h1>

      {items.length === 0 ? (
        <EmptyState title={t('admin.noPendingApprovals')} />
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {items.map((item) => (
            <div
              key={item.userId}
              className="bg-white rounded-2xl border border-[#D4AF37]/30 p-5 flex items-center justify-between gap-4 shadow-sm"
            >
              <div>
                <p className="text-xs font-semibold text-[#6B1D2F]">{item.matrimonyId}</p>
                <p className="font-serif font-bold text-base">{item.fullName}</p>
                <p className="text-xs text-stone-500">
                  {item.location} • {item.profileCompletion}%
                </p>
              </div>
              <Link to={`/admin/members/${item.userId}`}>
                <Button size="sm">{t('admin.review')}</Button>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
