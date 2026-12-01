import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassPanel, GlassStatCard } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { api } from '../../services/api';

interface AdminDashboardData {
  stats: {
    totalMembers: number;
    maleMembers: number;
    femaleMembers: number;
    pendingApprovals: number;
    approvedProfiles: number;
    rejectedProfiles: number;
    suspendedMembers: number;
    newRegistrations: number;
    activeMemberships: number;
    pendingReports: number;
  };
  recentActivities: Array<{
    id: string;
    action: string;
    targetType: string;
    targetId?: string;
    reason?: string;
    createdAt: string;
  }>;
}

export function AdminOverviewPage() {
  const { t } = useTranslation();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadAnalytics = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get<{ data: AdminDashboardData }>('/admin/dashboard');
      setData(res.data.data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAnalytics();
  }, []);

  if (loading) return <LoadingSkeleton count={4} />;
  if (error || !data) return <ErrorState onRetry={() => void loadAnalytics()} />;

  const statCards = [
    { label: t('admin.stats.total'), value: data.stats.totalMembers },
    { label: t('admin.stats.male'), value: data.stats.maleMembers },
    { label: t('admin.stats.female'), value: data.stats.femaleMembers },
    { label: t('admin.stats.pending'), value: data.stats.pendingApprovals },
    { label: t('admin.stats.approved'), value: data.stats.approvedProfiles },
    { label: t('admin.stats.rejected'), value: data.stats.rejectedProfiles },
    { label: t('admin.stats.suspended'), value: data.stats.suspendedMembers },
    { label: t('admin.stats.new30d'), value: data.stats.newRegistrations },
    { label: t('admin.stats.paid'), value: data.stats.activeMemberships },
    { label: t('admin.stats.reports'), value: data.stats.pendingReports },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
        {t('admin.nav.overview')}
      </h1>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {statCards.map((c) => (
          <GlassStatCard key={c.label} label={c.label} value={c.value} />
        ))}
      </div>

      <GlassPanel className="p-6 space-y-4">
        <h2 className="text-lg font-serif font-bold text-[#8B2452]">
          {t('admin.recentActivity')}
        </h2>
        {data.recentActivities.length === 0 ? (
          <p className="text-sm text-[#77717D]">{t('common.emptyTitle')}</p>
        ) : (
          <div className="divide-y divide-white/60 text-sm">
            {data.recentActivities.map((act) => (
              <div key={act.id} className="py-3 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#8B2452]">{act.action}</span>{' '}
                  <span className="text-[#77717D]">
                    ({act.targetType} {act.targetId ?? ''})
                  </span>
                  {act.reason && <p className="text-xs text-[#77717D]">{act.reason}</p>}
                </div>
                <span className="text-xs text-[#77717D]">
                  {new Date(act.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </GlassPanel>
    </div>
  );
}
