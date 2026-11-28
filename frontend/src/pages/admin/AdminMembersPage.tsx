import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { Eye, Phone, RefreshCw } from 'lucide-react';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { SAMPLE_PROFILES } from '@/data/sampleData';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateBlocks';

interface AdminMemberItem {
  uid: string;
  role: string;
  accountStatus: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
  displayName: string;
  matrimonyId: string | null;
  profileStatus: string;
  paymentStatus: string;
  nativeDistrict: string;
}

export const AdminMembersPage: React.FC = () => {
  const { t } = useI18n();
  const { isFirebaseConfigured } = useAuth();

  const [search, setSearch] = useState('');
  const [phoneLookup, setPhoneLookup] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [items, setItems] = useState<AdminMemberItem[]>([]);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const loadMembers = useCallback(async () => {
    if (!isFirebaseConfigured || !functions) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const fn = httpsCallable<unknown, { items: AdminMemberItem[]; totalCount: number }>(
        functions,
        'getAdminMembers'
      );
      const res = await fn({
        search: search.trim() || undefined,
        phoneLookup: /^\d{10}$/.test(phoneLookup.trim()) ? phoneLookup.trim() : undefined,
        status: statusFilter,
        limit: 30,
        offset: 0,
      });
      setItems(res.data.items);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [isFirebaseConfigured, search, phoneLookup, statusFilter]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const handleModerate = async (
    targetUid: string,
    accountStatus: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED'
  ) => {
    if (!functions) return;
    setBusyUid(targetUid);
    setErrorMsg(null);
    try {
      const fn = httpsCallable(functions, 'moderateMemberAccount');
      await fn({
        targetUid,
        accountStatus,
        reason: `Admin status change to ${accountStatus} from Member Management`,
      });
      await loadMembers();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {!isFirebaseConfigured && <Badge variant="gold">{t.common.sampleBadge}</Badge>}
          <h1 className="mt-1 font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
            {t.admin.members}
          </h1>
        </div>
        {isFirebaseConfigured && (
          <Button size="sm" variant="outline" onClick={() => void loadMembers()} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>
            Refresh
          </Button>
        )}
      </div>

      <Card className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
        <input
          placeholder="Search Matrimony ID or Member Name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2"
        />
        <div className="relative">
          <Phone className="h-4 w-4 text-charcoal-light absolute left-3 top-2.5" />
          <input
            placeholder="Exact 10-digit private phone lookup"
            maxLength={10}
            value={phoneLookup}
            onChange={(e) => setPhoneLookup(e.target.value)}
            className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 pl-9 pr-3 py-2"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        >
          <option value="ALL">All Account Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="DEACTIVATED">Deactivated</option>
        </select>
      </Card>

      {errorMsg && <ErrorState message={errorMsg} />}

      {loading ? (
        <LoadingState label="Loading members..." />
      ) : isFirebaseConfigured ? (
        items.length === 0 ? (
          <EmptyState title="No members matched" description="Try another Matrimony ID, name, or 10-digit phone number." />
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 dark:border-stone-800 bg-warm-cream/60 dark:bg-stone-800/60 text-xs uppercase text-charcoal-light">
                <tr>
                  <th className="p-4">Matrimony ID</th>
                  <th className="p-4">Member Name</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">District</th>
                  <th className="p-4">Account</th>
                  <th className="p-4">Profile</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {items.map((r) => (
                  <tr key={r.uid}>
                    <td className="p-4 font-semibold text-maroon-700 dark:text-gold-300">
                      {r.matrimonyId ?? '—'}
                    </td>
                    <td className="p-4">{r.displayName}</td>
                    <td className="p-4">{r.role}</td>
                    <td className="p-4">{r.nativeDistrict}</td>
                    <td className="p-4">
                      <Badge variant={r.accountStatus === 'ACTIVE' ? 'green' : 'red'}>
                        {r.accountStatus}
                      </Badge>
                    </td>
                    <td className="p-4">
                      <Badge variant="neutral">{r.profileStatus}</Badge>
                    </td>
                    <td className="p-4 text-right space-x-2">
                      <Link to={`/admin/review/${r.uid}`}>
                        <Button size="sm" variant="outline" leftIcon={<Eye className="h-3.5 w-3.5" />}>
                          View
                        </Button>
                      </Link>
                      {r.accountStatus === 'ACTIVE' ? (
                        <Button
                          size="sm"
                          variant="danger"
                          loading={busyUid === r.uid}
                          onClick={() => void handleModerate(r.uid, 'SUSPENDED')}
                        >
                          Suspend
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="primary"
                          loading={busyUid === r.uid}
                          onClick={() => void handleModerate(r.uid, 'ACTIVE')}
                        >
                          Reactivate
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 dark:border-stone-800 bg-warm-cream/60 dark:bg-stone-800/60 text-xs uppercase text-charcoal-light">
              <tr>
                <th className="p-4">Matrimony ID</th>
                <th className="p-4">Member Name</th>
                <th className="p-4">Role</th>
                <th className="p-4">District</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {SAMPLE_PROFILES.map((r) => (
                <tr key={r.uid}>
                  <td className="p-4 font-semibold text-maroon-700 dark:text-gold-300">{r.matrimonyId}</td>
                  <td className="p-4">{r.fullName}</td>
                  <td className="p-4">{r.role}</td>
                  <td className="p-4">{r.nativeDistrict}</td>
                  <td className="p-4"><Badge variant="green">{r.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
};
