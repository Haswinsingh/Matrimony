import React, { useCallback, useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { FileText, RefreshCw, X } from 'lucide-react';
import type { PaymentDocument, PaymentReceiptData, PaymentStatus } from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { SAMPLE_ADMIN_PAYMENTS } from '@/data/sampleData';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateBlocks';

interface PaymentHistoryResponse {
  items: PaymentDocument[];
  totalCount: number;
  summary: {
    totalRevenueInr: number;
    successCount: number;
    failedCount: number;
    pendingCount: number;
    refundedCount: number;
  };
}

export const AdminPaymentsPage: React.FC = () => {
  const { t } = useI18n();
  const { isFirebaseConfigured } = useAuth();

  const [statusFilter, setStatusFilter] = useState<'ALL' | PaymentStatus>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 15;

  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<PaymentHistoryResponse | null>(null);
  const [reconcilingOrderId, setReconcilingOrderId] = useState<string | null>(null);
  const [receiptModal, setReceiptModal] = useState<{
    receipt: PaymentReceiptData;
    html: string;
  } | null>(null);

  const loadPayments = useCallback(async () => {
    if (!isFirebaseConfigured || !functions) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const fn = httpsCallable<unknown, PaymentHistoryResponse>(functions, 'getPaymentHistory');
      const res = await fn({
        status: statusFilter,
        search: search.trim() || undefined,
        limit: pageSize,
        offset: page * pageSize,
      });
      setData(res.data);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [isFirebaseConfigured, statusFilter, search, page]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const handleReconcile = async (orderId: string) => {
    if (!functions) return;
    setReconcilingOrderId(orderId);
    setErrorMsg(null);
    try {
      const fn = httpsCallable(functions, 'reconcilePaymentStatus');
      await fn({ razorpayOrderId: orderId });
      await loadPayments();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setReconcilingOrderId(null);
    }
  };

  const handleViewReceipt = async (orderId: string) => {
    if (!functions) return;
    setErrorMsg(null);
    try {
      const fn = httpsCallable<unknown, { receipt: PaymentReceiptData; receiptHtml: string }>(
        functions,
        'generatePaymentReceipt'
      );
      const res = await fn({ razorpayOrderId: orderId });
      setReceiptModal({ receipt: res.data.receipt, html: res.data.receiptHtml });
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    }
  };

  const summary = data?.summary ?? {
    totalRevenueInr: 200,
    successCount: 2,
    failedCount: 0,
    pendingCount: 0,
    refundedCount: 0,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {!isFirebaseConfigured && <Badge variant="gold">{t.common.sampleBadge}</Badge>}
          <h1 className="mt-1 font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
            {t.admin.payments}
          </h1>
          <p className="text-sm text-charcoal-muted dark:text-stone-400">
            Server-verified Razorpay orders, receipts, and gateway reconciliation (manual paid
            override disabled).
          </p>
        </div>
        {isFirebaseConfigured && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => void loadPayments()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
        )}
      </div>

      {/* Revenue & Status Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <Card className="p-4">
          <span className="text-xs text-charcoal-light">Collected Revenue</span>
          <p className="mt-1 font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
            ₹{summary.totalRevenueInr.toLocaleString('en-IN')}
          </p>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-charcoal-light">Successful</span>
          <p className="mt-1 font-serif text-2xl font-bold text-emerald-700">{summary.successCount}</p>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-charcoal-light">Pending / Created</span>
          <p className="mt-1 font-serif text-2xl font-bold text-amber-600">{summary.pendingCount}</p>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-charcoal-light">Failed</span>
          <p className="mt-1 font-serif text-2xl font-bold text-red-600">{summary.failedCount}</p>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-charcoal-light">Refunded</span>
          <p className="mt-1 font-serif text-2xl font-bold text-stone-600">{summary.refundedCount}</p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        <input
          placeholder="Search Matrimony ID, Order ID, Payment ID, Receipt #..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          className="w-full sm:w-80 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
        />
        <select
          aria-label="Filter payment status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'ALL' | PaymentStatus);
            setPage(0);
          }}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
        >
          <option value="ALL">All Statuses</option>
          <option value="SUCCESS">SUCCESS</option>
          <option value="CREATED">CREATED</option>
          <option value="PENDING">PENDING</option>
          <option value="FAILED">FAILED</option>
          <option value="REFUNDED">REFUNDED</option>
        </select>
      </Card>

      {errorMsg && <ErrorState message={errorMsg} />}

      {loading ? (
        <LoadingState label="Loading verified payments..." />
      ) : isFirebaseConfigured ? (
        !data || data.items.length === 0 ? (
          <EmptyState title="No payments found" description="Try adjusting your status or search filter." />
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 dark:border-stone-800 bg-warm-cream/60 dark:bg-stone-800/60 text-xs uppercase text-charcoal-light">
                <tr>
                  <th className="p-4">Order / Txn ID</th>
                  <th className="p-4">Matrimony ID</th>
                  <th className="p-4">Member</th>
                  <th className="p-4">Amount</th>
                  <th className="p-4">Receipt #</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {data.items.map((p) => (
                  <tr key={p.razorpayOrderId}>
                    <td className="p-4 font-mono text-xs">
                      <div>{p.razorpayOrderId}</div>
                      {p.razorpayPaymentId && (
                        <div className="text-[11px] text-charcoal-light">{p.razorpayPaymentId}</div>
                      )}
                    </td>
                    <td className="p-4 font-semibold">{p.matrimonyId ?? '—'}</td>
                    <td className="p-4">{p.memberName}</td>
                    <td className="p-4 font-semibold">₹{p.amountInr}</td>
                    <td className="p-4 text-xs">{p.receiptNumber ?? '—'}</td>
                    <td className="p-4">
                      <Badge
                        variant={
                          p.status === 'SUCCESS'
                            ? 'green'
                            : p.status === 'FAILED'
                              ? 'red'
                              : 'amber'
                        }
                      >
                        {p.status}
                      </Badge>
                    </td>
                    <td className="p-4 text-right space-x-2">
                      {p.status === 'SUCCESS' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleViewReceipt(p.razorpayOrderId)}
                          leftIcon={<FileText className="h-3.5 w-3.5" />}
                        >
                          Receipt
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={reconcilingOrderId === p.razorpayOrderId}
                          onClick={() => void handleReconcile(p.razorpayOrderId)}
                        >
                          Reconcile
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {data.totalCount > pageSize && (
              <div className="p-4 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between text-xs">
                <span>
                  Page {page + 1} of {Math.ceil(data.totalCount / pageSize)} ({data.totalCount} records)
                </span>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={(page + 1) * pageSize >= data.totalCount}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Card>
        )
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 dark:border-stone-800 bg-warm-cream/60 dark:bg-stone-800/60 text-xs uppercase text-charcoal-light">
              <tr>
                <th className="p-4">Order ID</th>
                <th className="p-4">Matrimony ID</th>
                <th className="p-4">Member</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Receipt #</th>
                <th className="p-4">Status</th>
                <th className="p-4">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {SAMPLE_ADMIN_PAYMENTS.map((p) => (
                <tr key={p.orderId}>
                  <td className="p-4 font-mono text-xs">{p.orderId}</td>
                  <td className="p-4 font-semibold">{p.matrimonyId}</td>
                  <td className="p-4">{p.memberName}</td>
                  <td className="p-4 font-semibold">₹{p.amountInr}</td>
                  <td className="p-4 text-xs">{p.receiptNumber}</td>
                  <td className="p-4"><Badge variant="green">{p.status}</Badge></td>
                  <td className="p-4 text-xs">{p.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {receiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <Card goldAccent className="w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300">
                Receipt {receiptModal.receipt.receiptNumber}
              </h2>
              <button type="button" onClick={() => setReceiptModal(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="text-sm space-y-1.5">
              <p><strong>Matrimony ID:</strong> {receiptModal.receipt.matrimonyId}</p>
              <p><strong>Member:</strong> {receiptModal.receipt.memberName}</p>
              <p><strong>Transaction ID:</strong> {receiptModal.receipt.transactionId}</p>
              <p><strong>Order ID:</strong> {receiptModal.receipt.razorpayOrderId}</p>
              <p><strong>Amount:</strong> ₹{receiptModal.receipt.amountInr} ({receiptModal.receipt.currency})</p>
              <p><strong>Status:</strong> {receiptModal.receipt.status}</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReceiptModal(null)}>Close</Button>
              <Button
                onClick={() => {
                  const blob = new Blob([receiptModal.html], { type: 'text/html;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${receiptModal.receipt.receiptNumber}.html`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Download HTML Receipt
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
