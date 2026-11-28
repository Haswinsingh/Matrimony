import React, { useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateBlocks';

interface AuditItem {
  logId: string;
  actorUid: string;
  actorRole: string;
  action: string;
  targetCollection: string;
  targetId: string;
}

export const AdminReportsPage: React.FC = () => {
  const { t } = useI18n();
  const { isFirebaseConfigured } = useAuth();
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logs, setLogs] = useState<AuditItem[]>([]);

  useEffect(() => {
    if (!isFirebaseConfigured || !functions) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const fn = httpsCallable<unknown, { items: AuditItem[] }>(functions, 'getAuditLogs');
        const res = await fn({});
        setLogs(res.data.items);
      } catch (err) {
        setErrorMsg(mapFirebaseAuthError(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [isFirebaseConfigured]);

  return (
    <div className="space-y-6">
      <div>
        {!isFirebaseConfigured && <Badge variant="gold">{t.common.sampleBadge}</Badge>}
        <h1 className="mt-1 font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
          {t.admin.reports} &amp; Immutable Audit Trail
        </h1>
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}

      {loading ? (
        <LoadingState label="Loading audit logs..." />
      ) : isFirebaseConfigured ? (
        logs.length === 0 ? (
          <EmptyState title="No audit logs yet" />
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-stone-200 dark:border-stone-800 bg-warm-cream/60 dark:bg-stone-800/60 text-xs uppercase text-charcoal-light">
                <tr>
                  <th className="p-3.5">Action</th>
                  <th className="p-3.5">Actor Role</th>
                  <th className="p-3.5">Actor UID</th>
                  <th className="p-3.5">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {logs.map((l) => (
                  <tr key={l.logId}>
                    <td className="p-3.5 font-semibold text-maroon-700 dark:text-gold-300">{l.action}</td>
                    <td className="p-3.5">{l.actorRole}</td>
                    <td className="p-3.5 font-mono text-xs">{l.actorUid}</td>
                    <td className="p-3.5 font-mono text-xs">
                      {l.targetCollection}/{l.targetId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="p-6 space-y-2">
            <h2 className="font-serif text-lg font-semibold">Immutable Audit Trail</h2>
            <p className="text-xs text-charcoal-muted dark:text-stone-400">
              Every admin approval, rejection, suspension, payment capture, and role change is logged
              to <code>auditLogs</code>.
            </p>
          </Card>
        </div>
      )}
    </div>
  );
};
