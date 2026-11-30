import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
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
      <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
        {t('admin.nav.logs')}
      </h1>

      {logs.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="bg-white rounded-2xl border border-[#D4AF37]/30 divide-y divide-stone-100 shadow-sm">
          {logs.map((l) => (
            <div key={l.id} className="p-4 flex flex-wrap justify-between gap-2 text-sm">
              <div>
                <p className="font-semibold text-[#6B1D2F]">{l.action}</p>
                <p className="text-xs text-stone-600">
                  {l.targetType} {l.targetId ?? ''} {l.reason ? `— ${l.reason}` : ''}
                </p>
              </div>
              <span className="text-xs text-stone-400">
                {new Date(l.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
