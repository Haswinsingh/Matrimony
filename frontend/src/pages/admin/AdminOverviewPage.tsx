import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  IndianRupee,
  ShieldOff,
  Users,
  XCircle,
} from 'lucide-react';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { SAMPLE_ADMIN_METRICS } from '@/data/sampleData';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ErrorState, LoadingState } from '@/components/ui/StateBlocks';

interface DashboardStatsResponse {
  totalRegistrations: number;
  totalBrides: number;
  totalGrooms: number;
  pendingApprovals: number;
  approvedMembers: number;
  rejectedMembers: number;
  suspendedMembers: number;
  successfulPayments: number;
  totalRevenueInr: number;
  openComplaints: number;
  recentRegistrations: Array<{
    uid: string;
    matrimonyId: string | null;
    fullName: string;
    role: string;
    status: string;
    paymentStatus: string;
    nativeDistrict: string;
  }>;
}

export const AdminOverviewPage: React.FC = () => {
  const { t } = useI18n();
  const { isFirebaseConfigured } = useAuth();
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !functions) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const fn = httpsCallable<unknown, DashboardStatsResponse>(
          functions,
          'getAdminDashboardStats'
        );
        const res = await fn({});
        setStats(res.data);
      } catch (err) {
        setErrorMsg(mapFirebaseAuthError(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [isFirebaseConfigured]);

  const m: DashboardStatsResponse = stats ?? {
    totalRegistrations: SAMPLE_ADMIN_METRICS.totalRegistrations,
    totalBrides: SAMPLE_ADMIN_METRICS.brideCount,
    totalGrooms: SAMPLE_ADMIN_METRICS.groomCount,
    pendingApprovals: SAMPLE_ADMIN_METRICS.pendingApprovals,
    approvedMembers: SAMPLE_ADMIN_METRICS.approvedProfiles,
    rejectedMembers: SAMPLE_ADMIN_METRICS.rejectedProfiles,
    suspendedMembers: 0,
    successfulPayments: 0,
    totalRevenueInr: SAMPLE_ADMIN_METRICS.revenueInr,
    openComplaints: SAMPLE_ADMIN_METRICS.openComplaints,
    recentRegistrations: [],
  };

  if (loading) return <LoadingState label="Loading admin overview metrics..." />;

  const cards = [
    { label: 'Total Registrations', value: m.totalRegistrations, icon: <Users className="h-5 w-5 text-maroon-700 dark:text-gold-400" /> },
    { label: 'Total Brides', value: m.totalBrides, icon: <Users className="h-5 w-5 text-pink-700" /> },
    { label: 'Total Grooms', value: m.totalGrooms, icon: <Users className="h-5 w-5 text-indigo-700" /> },
    { label: 'Pending Approvals', value: m.pendingApprovals, icon: <Clock className="h-5 w-5 text-amber-600" /> },
    { label: 'Approved Members', value: m.approvedMembers, icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" /> },
    { label: 'Rejected Members', value: m.rejectedMembers, icon: <XCircle className="h-5 w-5 text-red-600" /> },
    { label: 'Suspended Members', value: m.suspendedMembers, icon: <ShieldOff className="h-5 w-5 text-stone-600" /> },
    { label: 'Verified Revenue (₹)', value: `₹${m.totalRevenueInr.toLocaleString('en-IN')}`, icon: <IndianRupee className="h-5 w-5 text-gold-600" /> },
    { label: 'Successful Payments', value: m.successfulPayments, icon: <CheckCircle2 className="h-5 w-5 text-emerald-700" /> },
    { label: 'Open Complaints', value: m.openComplaints, icon: <AlertTriangle className="h-5 w-5 text-red-600" /> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          {!isFirebaseConfigured && <Badge variant="gold">{t.common.sampleBadge}</Badge>}
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-maroon-700 dark:text-gold-300">
            {t.admin.overview}
          </h1>
        </div>
        <Link
          to="/admin/approvals"
          className="text-sm font-semibold text-maroon-700 dark:text-gold-300 hover:underline"
        >
          Review Pending Approvals →
        </Link>
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {cards.map((c) => (
          <Card key={c.label} className="p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-charcoal-light">{c.label}</span>
              {c.icon}
            </div>
            <p className="font-serif text-2xl font-bold text-charcoal dark:text-stone-100">
              {c.value}
            </p>
          </Card>
        ))}
      </div>

      {isFirebaseConfigured && m.recentRegistrations.length > 0 && (
        <Card className="overflow-x-auto">
          <div className="p-4 border-b border-stone-200 dark:border-stone-800">
            <h2 className="font-serif text-lg font-semibold">Recent Registrations</h2>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-warm-cream/60 dark:bg-stone-800/60 text-xs uppercase text-charcoal-light">
              <tr>
                <th className="p-3.5">Matrimony ID</th>
                <th className="p-3.5">Name</th>
                <th className="p-3.5">Role</th>
                <th className="p-3.5">District</th>
                <th className="p-3.5">Payment</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {m.recentRegistrations.map((r) => (
                <tr key={r.uid}>
                  <td className="p-3.5 font-semibold">{r.matrimonyId ?? '—'}</td>
                  <td className="p-3.5">{r.fullName || 'Draft User'}</td>
                  <td className="p-3.5">{r.role}</td>
                  <td className="p-3.5">{r.nativeDistrict || '—'}</td>
                  <td className="p-3.5"><Badge variant={r.paymentStatus === 'PAID' ? 'green' : 'amber'}>{r.paymentStatus}</Badge></td>
                  <td className="p-3.5"><Badge variant="neutral">{r.status}</Badge></td>
                  <td className="p-3.5 text-right">
                    <Link to={`/admin/review/${r.uid}`} className="text-xs font-semibold text-maroon-700 hover:underline">
                      Review →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
};
