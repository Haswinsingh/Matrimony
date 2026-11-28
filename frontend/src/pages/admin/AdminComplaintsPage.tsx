import React, { useCallback, useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateBlocks';

interface ComplaintItem {
  reportId: string;
  reporterUid: string;
  reportedUid: string;
  reportedMatrimonyId: string;
  reporterName: string;
  reportedName: string;
  reason: string;
  description: string;
  status: string;
  adminNotes?: string | null;
}

export const AdminComplaintsPage: React.FC = () => {
  const { t } = useI18n();
  const { isFirebaseConfigured } = useAuth();
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [items, setItems] = useState<ComplaintItem[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadComplaints = useCallback(async () => {
    if (!isFirebaseConfigured || !functions) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const fn = httpsCallable<unknown, { items: ComplaintItem[] }>(functions, 'getComplaints');
      const res = await fn({});
      setItems(res.data.items);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [isFirebaseConfigured]);

  useEffect(() => {
    void loadComplaints();
  }, [loadComplaints]);

  const handleResolve = async (
    reportId: string,
    status: 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED',
    suspendReportedUser = false
  ) => {
    if (!functions) return;
    const adminNotes = (notes[reportId] ?? '').trim() || `Marked ${status} by administrator.`;
    setBusyId(reportId);
    setErrorMsg(null);
    try {
      const fn = httpsCallable(functions, 'updateComplaintStatus');
      await fn({ reportId, status, adminNotes, suspendReportedUser });
      await loadComplaints();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        {!isFirebaseConfigured && <Badge variant="gold">{t.common.sampleBadge}</Badge>}
        <h1 className="mt-1 font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
          {t.admin.complaints}
        </h1>
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}

      {loading ? (
        <LoadingState label="Loading member complaints..." />
      ) : isFirebaseConfigured ? (
        items.length === 0 ? (
          <EmptyState title="No complaints reported" description="All member reports will appear here for moderator review." />
        ) : (
          <div className="space-y-4">
            {items.map((c) => (
              <Card key={c.reportId} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="red">{c.reason}</Badge>
                    <Badge variant={c.status === 'RESOLVED' ? 'green' : 'amber'}>{c.status}</Badge>
                    <Badge variant="maroon">{c.reportedMatrimonyId}</Badge>
                  </div>
                  <span className="text-xs text-charcoal-light">
                    Reporter: {c.reporterName} → Reported: {c.reportedName}
                  </span>
                </div>
                <p className="text-sm">{c.description}</p>
                <div className="flex flex-wrap gap-2 items-center pt-1">
                  <input
                    placeholder="Internal admin resolution notes..."
                    value={notes[c.reportId] ?? c.adminNotes ?? ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [c.reportId]: e.target.value }))}
                    className="flex-1 min-w-[200px] rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-1.5 text-xs"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    loading={busyId === c.reportId}
                    onClick={() => void handleResolve(c.reportId, 'RESOLVED', false)}
                  >
                    Mark Resolved
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    loading={busyId === c.reportId}
                    onClick={() => void handleResolve(c.reportId, 'RESOLVED', true)}
                  >
                    Resolve &amp; Suspend Account
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant="red">FAKE_PROFILE</Badge>
              <Badge variant="amber">OPEN</Badge>
            </div>
            <h2 className="font-semibold text-sm">Sample Complaint against TM-SAMPLE-999</h2>
            <p className="text-xs text-charcoal-muted dark:text-stone-400">
              Connect Firebase (.env.local) to manage live member reports.
            </p>
          </div>
        </Card>
      )}
    </div>
  );
};
