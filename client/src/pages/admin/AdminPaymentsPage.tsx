import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassBadge, GlassPanel, GlassStatCard, GlassTable } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Select } from '../../components/ui/Select';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { api } from '../../services/api';

interface AdminPaymentsData {
  analytics: {
    totalRevenueInr: number;
    capturedCount: number;
    activeSubscriptions: number;
    pendingRefunds: number;
  };
  payments: Array<{
    id: string;
    tier: string;
    amountInr: number;
    razorpayOrderId: string;
    status: string;
    createdAt: string;
  }>;
  refunds: Array<{
    id: string;
    amountInr: number;
    reason: string;
    status: string;
  }>;
}

export function AdminPaymentsPage() {
  const { t } = useTranslation();
  const [data, setData] = useState<AdminPaymentsData | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const loadPayments = async (filter = statusFilter) => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/admin/payments', {
        params: filter ? { status: filter } : {},
      });
      setData(res.data.data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPayments('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReviewRefund = async (
    refundId: string,
    decision: 'APPROVED' | 'REJECTED' | 'PROCESSED',
  ) => {
    try {
      await api.patch(`/admin/refunds/${refundId}`, {
        decision,
        resolutionNotes: `Admin marked refund as ${decision}`,
      });
      setToast({ type: 'success', text: `Refund ${decision}` });
      await loadPayments(statusFilter);
    } catch {
      setToast({ type: 'error', text: t('common.errorDescription') });
    }
  };

  if (loading) return <LoadingSkeleton count={3} />;
  if (error || !data) return <ErrorState onRetry={() => void loadPayments(statusFilter)} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
        {t('admin.nav.payments')}
      </h1>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <GlassStatCard
          label={t('payments.totalRevenue')}
          value={`₹${data.analytics.totalRevenueInr}`}
        />
        <GlassStatCard
          label={t('payments.capturedTx')}
          value={data.analytics.capturedCount}
        />
        <GlassStatCard
          label={t('admin.stats.paid')}
          value={data.analytics.activeSubscriptions}
        />
        <GlassStatCard
          label={t('payments.pendingRefunds')}
          value={data.analytics.pendingRefunds}
        />
      </div>

      <div className="max-w-xs">
        <Select
          label="Status Filter"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            void loadPayments(e.target.value);
          }}
          options={[
            { value: '', label: t('discovery.any') },
            { value: 'CAPTURED', label: 'CAPTURED' },
            { value: 'CREATED', label: 'CREATED' },
            { value: 'FAILED', label: 'FAILED' },
            { value: 'REFUNDED', label: 'REFUNDED' },
          ]}
        />
      </div>

      <GlassTable>
        <thead className="bg-white/60 text-xs uppercase text-[#8B2452]">
          <tr>
            <th className="px-4 py-3.5">Order ID</th>
            <th className="px-4 py-3.5">Tier</th>
            <th className="px-4 py-3.5">Amount</th>
            <th className="px-4 py-3.5">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/60">
          {data.payments.map((p) => (
            <tr key={p.id} className="hover:bg-white/35 transition-colors">
              <td className="px-4 py-3.5 font-mono text-xs">{p.razorpayOrderId}</td>
              <td className="px-4 py-3.5 font-semibold text-[#25212A]">{p.tier}</td>
              <td className="px-4 py-3.5">₹{p.amountInr}</td>
              <td className="px-4 py-3.5">
                <GlassBadge tone={p.status === 'CAPTURED' ? 'success' : 'neutral'}>
                  {p.status}
                </GlassBadge>
              </td>
            </tr>
          ))}
        </tbody>
      </GlassTable>

      {data.refunds.length > 0 && (
        <GlassPanel className="p-6 space-y-3">
          <h2 className="font-serif text-lg font-bold text-[#8B2452]">
            {t('payments.refundQueue')}
          </h2>
          {data.refunds.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-b border-white/60 last:border-0 text-sm"
            >
              <div>
                <p className="font-semibold text-[#25212A]">
                  ₹{r.amountInr} — {r.status}
                </p>
                <p className="text-xs text-[#77717D]">{r.reason}</p>
              </div>
              {r.status === 'REQUESTED' && (
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => void handleReviewRefund(r.id, 'PROCESSED')}>
                    Mark Processed
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleReviewRefund(r.id, 'REJECTED')}
                  >
                    Reject
                  </Button>
                </div>
              )}
            </div>
          ))}
        </GlassPanel>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
