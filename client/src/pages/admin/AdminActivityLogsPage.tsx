import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassPanel } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { api } from '../../services/api';

interface AuditLogRow {
  id: string;
  adminId: string;
  action: string;
  targetType: string;
  targetId?: string;
  reason?: string;
  createdAt: string;
}

export function AdminActivityLogsPage() {
  const { t } = useTranslation();
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadLogs = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/admin/logs');
      setLogs(res.data.data ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLogs();
  }, []);

  if (loading) return <LoadingSkeleton count={3} />;
  if (error) return <ErrorState onRetry={() => void loadLogs()} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
        {t('admin.nav.logs')}
      </h1>

      {logs.length === 0 ? (
        <EmptyState />
      ) : (
        <GlassPanel className="divide-y divide-white/60 overflow-hidden">
          {logs.map((l) => (
            <div key={l.id} className="p-4 sm:p-5 flex flex-wrap justify-between gap-2 text-sm">
              <div>
                <p className="font-semibold text-[#8B2452]">{l.action}</p>
                <p className="text-xs text-[#77717D]">
                  {l.targetType} {l.targetId ?? ''} {l.reason ? `— ${l.reason}` : ''}
                </p>
              </div>
              <span className="text-xs text-[#77717D]">
                {new Date(l.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </GlassPanel>
      )}
    </div>
  );
}
