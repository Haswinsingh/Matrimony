import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { Check, Eye, X } from 'lucide-react';
import type { PublicProfileDocument } from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { SAMPLE_ADMIN_PENDING_QUEUE } from '@/data/sampleData';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateBlocks';

export const AdminApprovalsPage: React.FC = () => {
  const { t } = useI18n();
  const { isFirebaseConfigured } = useAuth();

  const [statusFilter, setStatusFilter] = useState('PENDING_APPROVAL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 15;

  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [items, setItems] = useState<PublicProfileDocument[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    if (!isFirebaseConfigured || !functions) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const fn = httpsCallable<
        unknown,
        { items: PublicProfileDocument[]; totalCount: number }
      >(functions, 'getPendingApprovals');
      const res = await fn({
        status: statusFilter,
        role: roleFilter,
        paymentStatus: paymentFilter,
        search: search.trim() || undefined,
        limit: pageSize,
        offset: page * pageSize,
      });
      setItems(res.data.items);
      setTotalCount(res.data.totalCount);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [isFirebaseConfigured, statusFilter, roleFilter, paymentFilter, search, page]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleApprove = async (targetUid: string) => {
    if (!functions) return;
    setBusyUid(targetUid);
    setErrorMsg(null);
    try {
      const fn = httpsCallable(functions, 'approveProfile');
      await fn({ targetUid });
      await loadQueue();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyUid(null);
    }
  };

  const handleReject = async (targetUid: string) => {
    if (!functions) return;
    const reason = (rejectReasons[targetUid] ?? '').trim();
    if (reason.length < 5) {
      setErrorMsg('Please enter a clear rejection reason (at least 5 characters) before rejecting.');
      return;
    }
    setBusyUid(targetUid);
    setErrorMsg(null);
    try {
      const fn = httpsCallable(functions, 'rejectProfile');
      await fn({ targetUid, reason });
      await loadQueue();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        {!isFirebaseConfigured && <Badge variant="gold">{t.common.sampleBadge}</Badge>}
        <h1 className="mt-1 font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
          {t.admin.approvals}
        </h1>
        <p className="text-sm text-charcoal-muted dark:text-stone-400">
          Review paid profiles, inspect full details &amp; horoscope documents, and approve or reject
          with an audit-logged reason.
        </p>
      </div>

      {/* Filters */}
      <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
        <input
          placeholder="Search Matrimony ID or Name..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(0);
          }}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        >
          <option value="PENDING_APPROVAL">Pending Approval</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="ALL">All Statuses</option>
        </select>
        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(0);
          }}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        >
          <option value="ALL">All Roles (Bride &amp; Groom)</option>
          <option value="BRIDE">Brides Only</option>
          <option value="GROOM">Grooms Only</option>
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => {
            setPaymentFilter(e.target.value);
            setPage(0);
          }}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        >
          <option value="ALL">All Payment Statuses</option>
          <option value="PAID">Paid Only</option>
          <option value="UNPAID">Unpaid Only</option>
        </select>
      </Card>

      {errorMsg && <ErrorState message={errorMsg} />}

      {loading ? (
        <LoadingState label="Loading approval queue..." />
      ) : isFirebaseConfigured ? (
        items.length === 0 ? (
          <EmptyState
            title="No profiles match these filters"
            description="Adjust status, role, or payment filters to inspect other registrations."
          />
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <Card key={item.uid} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="maroon">{item.matrimonyId ?? 'No ID Yet'}</Badge>
                    <Badge variant={item.paymentStatus === 'PAID' ? 'green' : 'red'}>
                      Payment: {item.paymentStatus}
                    </Badge>
                    <Badge variant={item.status === 'APPROVED' ? 'green' : 'amber'}>
                      {item.status}
                    </Badge>
                  </div>
                  <h2 className="font-serif text-lg font-semibold">
                    {item.fullName} ({item.gender}, {item.age} yrs)
                  </h2>
                  <p className="text-xs text-charcoal-muted dark:text-stone-400">
                    {item.qualification} • {item.occupation} • {item.nativePlace}, {item.nativeDistrict}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/admin/review/${item.uid}`}>
                    <Button size="sm" variant="outline" leftIcon={<Eye className="h-3.5 w-3.5" />}>
                      Review
                    </Button>
                  </Link>
                  {item.status === 'PENDING_APPROVAL' && (
                    <>
                      <input
                        placeholder="Mandatory rejection reason"
                        value={rejectReasons[item.uid] ?? ''}
                        onChange={(e) =>
                          setRejectReasons((prev) => ({ ...prev, [item.uid]: e.target.value }))
                        }
                        className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-1.5 text-xs"
                      />
                      <Button
                        size="sm"
                        variant="primary"
                        loading={busyUid === item.uid}
                        onClick={() => void handleApprove(item.uid)}
                        leftIcon={<Check className="h-3.5 w-3.5" />}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        loading={busyUid === item.uid}
                        onClick={() => void handleReject(item.uid)}
                        leftIcon={<X className="h-3.5 w-3.5" />}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            ))}

            {totalCount > pageSize && (
              <div className="flex items-center justify-between text-xs pt-2">
                <span>
                  Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, totalCount)} of{' '}
                  {totalCount}
                </span>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={(page + 1) * pageSize >= totalCount}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )
      ) : (
        <div className="space-y-4">
          {SAMPLE_ADMIN_PENDING_QUEUE.map((item) => (
            <Card key={item.uid} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="maroon">{item.matrimonyId}</Badge>
                  <Badge variant="green">Payment: {item.paymentStatus}</Badge>
                  <Badge variant="amber">PENDING_APPROVAL</Badge>
                </div>
                <h2 className="font-serif text-lg font-semibold">{item.fullName}</h2>
                <p className="text-xs text-charcoal-muted dark:text-stone-400">
                  Role: {item.role} • Native District: {item.nativeDistrict} • Submitted: {item.submittedAt}
                </p>
              </div>
              <Link to={`/admin/review/${item.uid}`}>
                <Button size="sm" variant="outline" leftIcon={<Eye className="h-3.5 w-3.5" />}>
                  Preview Review Screen
                </Button>
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
