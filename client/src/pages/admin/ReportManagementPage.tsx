import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassBadge, GlassCard } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { api } from '../../services/api';

interface AdminReportRow {
  id: string;
  reason: string;
  details?: string;
  status: string;
  reporterMatrimonyId: string;
  reportedMatrimonyId: string;
  reportedFullName: string;
  resolutionNotes?: string;
}

export function ReportManagementPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<AdminReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const loadReports = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/admin/reports');
      setItems(res.data.data ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReports();
  }, []);

  const handleResolve = async (
    id: string,
    status: 'REVIEWED' | 'DISMISSED' | 'ACTION_TAKEN',
  ) => {
    const notes = notesById[id]?.trim() || `Marked as ${status}`;
    try {
      await api.patch(`/admin/reports/${id}`, { status, resolutionNotes: notes });
      setToast({ type: 'success', text: `Report ${status}` });
      await loadReports();
    } catch {
      setToast({ type: 'error', text: t('common.errorDescription') });
    }
  };

  if (loading) return <LoadingSkeleton count={3} />;
  if (error) return <ErrorState onRetry={() => void loadReports()} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
        {t('admin.nav.reports')}
      </h1>

      {items.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="space-y-4">
          {items.map((r) => (
            <GlassCard key={r.id} className="p-5 sm:p-6 space-y-3 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#8B2452]">
                    {r.reportedFullName} ({r.reportedMatrimonyId})
                  </span>
                  <p className="text-xs text-[#77717D]">
                    Reason: {r.reason} • Reporter: {r.reporterMatrimonyId}
                  </p>
                </div>
                <GlassBadge tone={r.status === 'PENDING' ? 'warning' : 'success'}>
                  {r.status}
                </GlassBadge>
              </div>
              {r.details && <p className="text-xs text-[#25212A]/85">{r.details}</p>}

              {r.status === 'PENDING' ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  <input
                    type="text"
                    placeholder={t('admin.resolutionPlaceholder')}
                    value={notesById[r.id] ?? ''}
                    onChange={(e) =>
                      setNotesById((prev) => ({ ...prev, [r.id]: e.target.value }))
                    }
                    className="flex-1 min-w-[200px] px-3.5 py-2 rounded-[12px] glass-input text-xs focus:outline-none"
                  />
                  <Button
                    size="sm"
                    onClick={() => void handleResolve(r.id, 'ACTION_TAKEN')}
                  >
                    Action Taken
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleResolve(r.id, 'REVIEWED')}
                  >
                    Reviewed
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleResolve(r.id, 'DISMISSED')}
                  >
                    Dismiss
                  </Button>
                </div>
              ) : (
                r.resolutionNotes && (
                  <p className="text-xs text-emerald-800">Resolution: {r.resolutionNotes}</p>
                )
              )}
            </GlassCard>
          ))}
        </div>
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
