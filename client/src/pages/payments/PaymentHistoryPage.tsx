import { AxiosError } from 'axios';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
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
      <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
        {t('payments.paymentHistory')}
      </h1>

      {items.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="bg-white rounded-2xl border border-[#D4AF37]/30 overflow-x-auto shadow-sm">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF6F0] text-xs uppercase text-[#6B1D2F]">
              <tr>
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {items.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono text-xs">{p.razorpayOrderId}</td>
                  <td className="px-4 py-3 font-semibold">{p.tier}</td>
                  <td className="px-4 py-3">₹{p.amountInr}</td>
                  <td className="px-4 py-3">{p.status}</td>
                  <td className="px-4 py-3">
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
          </table>
        </div>
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
