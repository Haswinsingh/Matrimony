import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { Edit3, Eye, Phone, RefreshCw, X } from 'lucide-react';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { SAMPLE_PROFILES } from '@/data/sampleData';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FormInput } from '@/components/ui/Input';
import { EmptyState, ErrorState, LoadingState, SampleDataBanner } from '@/components/ui/StateBlocks';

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
  const { lang, t } = useI18n();
  const { isFirebaseConfigured } = useAuth();

  const [search, setSearch] = useState('');
  const [phoneLookup, setPhoneLookup] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [items, setItems] = useState<AdminMemberItem[]>([]);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const [moderateTarget, setModerateTarget] = useState<{
    member: AdminMemberItem;
    nextStatus: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
  } | null>(null);
  const [moderateReason, setModerateReason] = useState('');

  const [editTarget, setEditTarget] = useState<AdminMemberItem | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editQualification, setEditQualification] = useState('');
  const [editOccupation, setEditOccupation] = useState('');
  const [editWorkLocation, setEditWorkLocation] = useState('');
  const [editNativeDistrict, setEditNativeDistrict] = useState('');
  const [editCaste, setEditCaste] = useState('');
  const [editReason, setEditReason] = useState('');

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

  const confirmModerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!functions || !moderateTarget) return;
    if (moderateReason.trim().length < 5) {
      setErrorMsg('Please enter an audit reason (minimum 5 characters).');
      return;
    }
    setBusyUid(moderateTarget.member.uid);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const fn = httpsCallable(functions, 'moderateMemberAccount');
      await fn({
        targetUid: moderateTarget.member.uid,
        accountStatus: moderateTarget.nextStatus,
        reason: moderateReason.trim(),
      });
      setSuccessMsg(
        `${moderateTarget.member.matrimonyId ?? moderateTarget.member.displayName} updated to ${moderateTarget.nextStatus}.`
      );
      setModerateTarget(null);
      setModerateReason('');
      await loadMembers();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyUid(null);
    }
  };

  const openEditModal = (m: AdminMemberItem) => {
    setEditTarget(m);
    setEditFullName(m.displayName);
    setEditQualification('');
    setEditOccupation('');
    setEditWorkLocation('');
    setEditNativeDistrict(m.nativeDistrict || '');
    setEditCaste('');
    setEditReason('');
  };

  const submitMemberEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!functions || !editTarget) return;
    if (editReason.trim().length < 4) {
      setErrorMsg('Please specify an administrative edit reason (min 4 characters).');
      return;
    }
    setBusyUid(editTarget.uid);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const fn = httpsCallable(functions, 'adminUpdateMemberProfile');
      await fn({
        targetUid: editTarget.uid,
        reason: editReason.trim(),
        updates: {
          ...(editFullName.trim() ? { fullName: editFullName.trim() } : {}),
          ...(editQualification.trim() ? { qualification: editQualification.trim() } : {}),
          ...(editOccupation.trim() ? { occupation: editOccupation.trim() } : {}),
          ...(editWorkLocation.trim() ? { workLocation: editWorkLocation.trim() } : {}),
          ...(editNativeDistrict.trim() ? { nativeDistrict: editNativeDistrict.trim() } : {}),
          ...(editCaste.trim() ? { caste: editCaste.trim() } : {}),
        },
      });
      setSuccessMsg(`Profile updates saved and audit-logged for ${editTarget.matrimonyId ?? editTarget.uid}.`);
      setEditTarget(null);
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
            {lang === 'ta' ? 'புதுப்பி' : 'Refresh'}
          </Button>
        )}
      </div>

      <Card className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
        <input
          placeholder={lang === 'ta' ? 'வரன் எண் அல்லது பெயர்...' : 'Search Matrimony ID or Member Name...'}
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

      {errorMsg && <ErrorState message={errorMsg} onRetry={() => void loadMembers()} />}
      {successMsg && <SampleDataBanner message={successMsg} />}

      {loading ? (
        <LoadingState label="Loading members..." />
      ) : isFirebaseConfigured ? (
        items.length === 0 ? (
          <EmptyState title="No members matched" description="Try another Matrimony ID, name, or 10-digit phone number." />
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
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
                    <td className="p-4 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        <Link to={`/admin/review/${r.uid}`}>
                          <Button size="sm" variant="outline" leftIcon={<Eye className="h-3.5 w-3.5" />}>
                            View
                          </Button>
                        </Link>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditModal(r)}
                          leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                        >
                          Edit
                        </Button>
                        {r.accountStatus === 'ACTIVE' ? (
                          <Button
                            size="sm"
                            variant="danger"
                            loading={busyUid === r.uid}
                            onClick={() => {
                              setModerateTarget({ member: r, nextStatus: 'SUSPENDED' });
                              setModerateReason('');
                            }}
                          >
                            Suspend
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="primary"
                            loading={busyUid === r.uid}
                            onClick={() => {
                              setModerateTarget({ member: r, nextStatus: 'ACTIVE' });
                              setModerateReason('');
                            }}
                          >
                            Reactivate
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm">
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

      {/* Confirmation Dialog for Account Moderation */}
      {moderateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-maroon-700 dark:text-gold-300">
                Confirm Status Change ({moderateTarget.nextStatus})
              </h2>
              <button
                type="button"
                aria-label="Close moderation dialog"
                onClick={() => setModerateTarget(null)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-charcoal-muted dark:text-stone-400">
              Target: <strong>{moderateTarget.member.displayName}</strong> ({moderateTarget.member.matrimonyId ?? moderateTarget.member.uid})
            </p>
            <form onSubmit={confirmModerate} className="space-y-3">
              <textarea
                rows={3}
                required
                minLength={5}
                placeholder="Mandatory audit-logged reason..."
                value={moderateReason}
                onChange={(e) => setModerateReason(e.target.value)}
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setModerateTarget(null)}>
                  {t.common.cancel}
                </Button>
                <Button
                  type="submit"
                  variant={moderateTarget.nextStatus === 'SUSPENDED' ? 'danger' : 'primary'}
                  loading={busyUid === moderateTarget.member.uid}
                >
                  Confirm {moderateTarget.nextStatus}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Admin Edit Member Profile Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-maroon-700 dark:text-gold-300">
                Edit Member Profile ({editTarget.matrimonyId ?? editTarget.uid})
              </h2>
              <button type="button" aria-label="Close edit dialog" onClick={() => setEditTarget(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={submitMemberEdit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormInput label="Full Name" value={editFullName} onChange={(e) => setEditFullName(e.target.value)} />
                <FormInput label="Native District" value={editNativeDistrict} onChange={(e) => setEditNativeDistrict(e.target.value)} />
                <FormInput label="Qualification (Optional update)" value={editQualification} onChange={(e) => setEditQualification(e.target.value)} />
                <FormInput label="Occupation (Optional update)" value={editOccupation} onChange={(e) => setEditOccupation(e.target.value)} />
                <FormInput label="Work Location (Optional update)" value={editWorkLocation} onChange={(e) => setEditWorkLocation(e.target.value)} />
                <FormInput label="Caste (Optional update)" value={editCaste} onChange={(e) => setEditCaste(e.target.value)} />
              </div>
              <FormInput
                label="Mandatory Admin Audit Reason"
                required
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="e.g. Verified spelling correction requested by member"
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                  {t.common.cancel}
                </Button>
                <Button type="submit" loading={busyUid === editTarget.uid}>
                  Save Profile Edit
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
};
