import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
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
      <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
        {t('admin.nav.payments')}
      </h1>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-4 shadow-sm">
          <p className="text-xs text-stone-500">{t('payments.totalRevenue')}</p>
          <p className="text-2xl font-serif font-bold">₹{data.analytics.totalRevenueInr}</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-4 shadow-sm">
          <p className="text-xs text-stone-500">{t('payments.capturedTx')}</p>
          <p className="text-2xl font-serif font-bold">{data.analytics.capturedCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-4 shadow-sm">
          <p className="text-xs text-stone-500">{t('admin.stats.paid')}</p>
          <p className="text-2xl font-serif font-bold">{data.analytics.activeSubscriptions}</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-4 shadow-sm">
          <p className="text-xs text-stone-500">{t('payments.pendingRefunds')}</p>
          <p className="text-2xl font-serif font-bold">{data.analytics.pendingRefunds}</p>
        </div>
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

      <div className="bg-white rounded-2xl border border-[#D4AF37]/30 overflow-x-auto shadow-sm">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#FAF6F0] text-xs uppercase text-[#6B1D2F]">
            <tr>
              <th className="px-4 py-3">Order ID</th>
              <th className="px-4 py-3">Tier</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {data.payments.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono text-xs">{p.razorpayOrderId}</td>
                <td className="px-4 py-3 font-semibold">{p.tier}</td>
                <td className="px-4 py-3">₹{p.amountInr}</td>
                <td className="px-4 py-3">{p.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data.refunds.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-6 shadow-sm space-y-3">
          <h2 className="font-serif font-bold text-[#6B1D2F]">{t('payments.refundQueue')}</h2>
          {data.refunds.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-stone-100 text-sm">
              <div>
                <p className="font-semibold">
                  ₹{r.amountInr} — {r.status}
                </p>
                <p className="text-xs text-stone-500">{r.reason}</p>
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
        </div>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
