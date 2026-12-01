import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassCard } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { api } from '../../services/api';

interface MemberVerifyRow {
  userId: string;
  matrimonyId: string;
  fullName: string;
  isVerified: boolean;
  approvalStatus: string;
}

export function ProfileVerificationPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<MemberVerifyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadMembers = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/admin/members', { params: { limit: 30 } });
      setItems((res.data.data ?? []).filter((m: MemberVerifyRow) => !m.isVerified));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMembers();
  }, []);

  if (loading) return <LoadingSkeleton count={3} />;
  if (error) return <ErrorState onRetry={() => void loadMembers()} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
          {t('admin.nav.verification')}
        </h1>
        <p className="text-xs text-[#77717D] mt-1">{t('admin.verificationDisclaimer')}</p>
      </div>

      {items.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {items.map((m) => (
            <GlassCard
              key={m.userId}
              hover
              className="p-5 flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-xs font-semibold text-[#8B2452]">{m.matrimonyId}</p>
                <p className="font-serif font-bold text-lg text-[#25212A]">{m.fullName}</p>
                <p className="text-xs text-[#77717D]">{m.approvalStatus}</p>
              </div>
              <Link to={`/admin/members/${m.userId}`}>
                <Button variant="outline" size="sm">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{t('admin.inspect')}</span>
                </Button>
              </Link>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
