import { AxiosError } from 'axios';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassBadge, GlassTable } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { api } from '../../services/api';

interface PaymentRow {
  id: string;
  tier: string;
  amountInr: number;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  status: string;
  actionType: string;
  createdAt: string;
}

export function PaymentHistoryPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const loadHistory = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/payments/history');
      setItems(res.data.data ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleRequestRefund = async (paymentId: string) => {
    try {
      await api.post('/payments/refunds', {
        paymentId,
        reason: 'Member requested refund review',
      });
      setToast({ type: 'success', text: t('payments.refundRequested') });
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    }
  };

  if (loading) return <LoadingSkeleton count={2} />;
  if (error) return <ErrorState onRetry={() => void loadHistory()} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
        {t('payments.paymentHistory')}
      </h1>

      {items.length === 0 ? (
        <EmptyState />
      ) : (
        <GlassTable>
          <thead className="bg-white/60 text-xs uppercase text-[#8B2452]">
            <tr>
              <th className="px-4 py-3.5">Order ID</th>
              <th className="px-4 py-3.5">Plan</th>
              <th className="px-4 py-3.5">Amount</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/60">
            {items.map((p) => (
              <tr key={p.id} className="hover:bg-white/35 transition-colors">
                <td className="px-4 py-3.5 font-mono text-xs">{p.razorpayOrderId}</td>
                <td className="px-4 py-3.5 font-semibold text-[#25212A]">{p.tier}</td>
                <td className="px-4 py-3.5 font-medium">₹{p.amountInr}</td>
                <td className="px-4 py-3.5">
                  <GlassBadge tone={p.status === 'CAPTURED' ? 'success' : 'neutral'}>
                    {p.status}
                  </GlassBadge>
                </td>
                <td className="px-4 py-3.5">
                  {p.status === 'CAPTURED' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void handleRequestRefund(p.id)}
                    >
                      {t('payments.requestRefund')}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </GlassTable>
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
