import { AxiosError } from 'axios';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassBadge, GlassPanel } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { api } from '../../services/api';

interface AdminMemberDetailsData {
  user: {
    id: string;
    matrimonyId: string;
    fullName: string;
    gender: string;
    isEmailVerified: boolean;
    isMobileVerified: boolean;
    isSuspended: boolean;
    deactivationRequestedAt?: string;
    deactivationReason?: string;
  };
  profile: {
    age?: number;
    heightCm?: number;
    religion?: string;
    caste?: string;
    education?: string;
    occupation?: string;
    approvalStatus: string;
    isVerified: boolean;
    verificationEvidence?: string;
    photos: Array<{ url: string; publicId: string; isPrimary: boolean }>;
    reviewHistory: Array<{
      action: string;
      reason?: string;
      internalNote?: string;
      createdAt: string;
    }>;
  };
}

export function MemberDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const [data, setData] = useState<AdminMemberDetailsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reason, setReason] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [evidence, setEvidence] = useState('');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [confirmSuspend, setConfirmSuspend] = useState(false);

  const loadDetails = async () => {
    if (!id) return;
    setLoading(true);
    setError(false);
    try {
      const res = await api.get<{ data: AdminMemberDetailsData }>(`/admin/members/${id}`);
      setData(res.data.data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleApproval = async (decision: 'APPROVED' | 'REJECTED' | 'CORRECTION_REQUESTED') => {
    if (!data) return;
    try {
      await api.patch(`/admin/approvals/${data.user.id}`, {
        decision,
        reason: reason.trim() || undefined,
        internalNote: internalNote.trim() || undefined,
      });
      setToast({ type: 'success', text: `Profile ${decision}` });
      setReason('');
      setInternalNote('');
      await loadDetails();
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    }
  };

  const handleVerify = async () => {
    if (!data) return;
    try {
      await api.patch(`/admin/verification/${data.user.id}`, {
        evidence: evidence.trim() || 'Manual administrative review completed',
        internalNote: internalNote.trim() || undefined,
      });
      setToast({ type: 'success', text: t('admin.verifiedSuccess') });
      setEvidence('');
      await loadDetails();
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    }
  };

  const handleSuspendRestore = async () => {
    if (!data) return;
    const action = data.user.isSuspended ? 'RESTORE' : 'SUSPEND';
    try {
      await api.patch(`/admin/members/${data.user.id}/status`, {
        action,
        reason: reason.trim() || `Administrative ${action.toLowerCase()}`,
      });
      setConfirmSuspend(false);
      setToast({ type: 'success', text: `Account ${action.toLowerCase()}ed` });
      await loadDetails();
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
      setConfirmSuspend(false);
    }
  };

  if (loading) return <LoadingSkeleton count={3} />;
  if (error || !data) return <ErrorState onRetry={() => void loadDetails()} />;

  return (
    <div className="space-y-6">
      <GlassPanel className="p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#8B2452]">{data.user.matrimonyId}</p>
            <h1 className="text-2xl font-serif font-bold text-[#25212A]">{data.user.fullName}</h1>
            <div className="flex items-center gap-2 mt-1">
              <GlassBadge tone="brand">{data.profile.approvalStatus}</GlassBadge>
              <GlassBadge tone={data.profile.isVerified ? 'success' : 'neutral'}>
                {data.profile.isVerified ? 'Manually Verified' : 'Unverified'}
              </GlassBadge>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => setConfirmSuspend(true)}>
            {data.user.isSuspended ? t('admin.restore') : t('admin.suspend')}
          </Button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 text-sm glass-subtle p-4 rounded-2xl">
          <p>
            <strong>Age / Height:</strong> {data.profile.age ?? '-'} /{' '}
            {data.profile.heightCm ?? '-'} cm
          </p>
          <p>
            <strong>Community:</strong> {data.profile.religion ?? '-'} /{' '}
            {data.profile.caste ?? '-'}
          </p>
          <p>
            <strong>Education:</strong> {data.profile.education ?? '-'}
          </p>
          <p>
            <strong>Occupation:</strong> {data.profile.occupation ?? '-'}
          </p>
        </div>

        {data.profile.photos.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {data.profile.photos.map((ph) => (
              <img
                key={ph.publicId}
                src={ph.url}
                alt={data.user.matrimonyId}
                className="w-full h-32 object-cover rounded-2xl border border-white/80"
              />
            ))}
          </div>
        )}

        <div className="space-y-3 pt-2">
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('admin.reasonPlaceholder')}
            className="w-full px-3.5 py-2.5 rounded-[13px] glass-input text-sm focus:outline-none"
          />
          <input
            type="text"
            value={internalNote}
            onChange={(e) => setInternalNote(e.target.value)}
            placeholder={t('admin.internalNotePlaceholder')}
            className="w-full px-3.5 py-2.5 rounded-[13px] glass-input text-sm focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void handleApproval('APPROVED')}>
              {t('admin.approve')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleApproval('CORRECTION_REQUESTED')}
            >
              {t('admin.requestCorrections')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="!text-red-700 hover:!bg-red-50/80"
              onClick={() => void handleApproval('REJECTED')}
            >
              {t('admin.reject')}
            </Button>
          </div>
        </div>

        <div className="pt-4 border-t border-white/60 space-y-2.5">
          <p className="text-sm font-semibold text-[#8B2452]">
            {t('admin.manualVerification')}
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              placeholder={t('admin.evidencePlaceholder')}
              className="flex-1 min-w-[220px] px-3.5 py-2.5 rounded-[13px] glass-input text-sm focus:outline-none"
            />
            <Button variant="secondary" size="sm" onClick={() => void handleVerify()}>
              {t('admin.markVerified')}
            </Button>
          </div>
        </div>
      </GlassPanel>

      {/* Review History */}
      <GlassPanel className="p-6 space-y-3">
        <h2 className="font-serif text-lg font-bold text-[#8B2452]">
          {t('admin.reviewHistory')}
        </h2>
        {data.profile.reviewHistory.length === 0 ? (
          <p className="text-sm text-[#77717D]">{t('common.emptyTitle')}</p>
        ) : (
          <div className="space-y-2 text-xs">
            {data.profile.reviewHistory.map((h, i) => (
              <div key={i} className="p-3.5 rounded-xl glass-subtle flex justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#8B2452]">{h.action}</span>
                  {h.reason && <span className="ml-2 text-[#25212A]">— {h.reason}</span>}
                </div>
                <span className="text-[#77717D]">
                  {new Date(h.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </GlassPanel>

      <ConfirmDialog
        isOpen={confirmSuspend}
        title={data.user.isSuspended ? t('admin.restore') : t('admin.suspend')}
        description={t('admin.suspendConfirm')}
        confirmLabel={t('dash.confirm')}
        cancelLabel={t('dash.cancel')}
        onConfirm={() => void handleSuspendRestore()}
        onCancel={() => setConfirmSuspend(false)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
