import { AxiosError } from 'axios';
import {
  Ban,
  Bookmark,
  Flag,
  Heart,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { ReportProfileDialog } from '../../components/discovery/ReportProfileDialog';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { api } from '../../services/api';

interface ProfileDetailsPayload {
  profile: {
    id: string;
    userId: string;
    matrimonyId: string;
    fullName: string;
    age: number;
    heightCm: number;
    maritalStatus: string;
    religion: string;
    caste: string;
    motherTongue: string;
    nativePlace?: string;
    nativeDistrict: string;
    currentLocation: { city: string; state: string; country: string };
    education: string;
    college?: string;
    occupation: string;
    company?: string;
    annualIncomeInr: number;
    aboutMe?: string;
    familyDetails?: {
      fatherOccupation?: string;
      motherOccupation?: string;
      familyType?: string;
      familyStatus?: string;
    };
    photos: Array<{ url: string; isPrimary: boolean }>;
    isVerified: boolean;
  };
  horoscope: {
    rasi: string;
    nakshatra: string;
    lagnam?: string;
    dosham: string;
    birthPlace: string;
  } | null;
  privateContact?: {
    primaryEmail: string;
    primaryMobile: string;
  };
  match?: {
    matchPercentage: number;
    matchedCriteria: string[];
    differingCriteria: string[];
    methodologyNote: string;
  } | null;
  interaction: {
    isShortlisted: boolean;
    sentInterestStatus: string | null;
    sentInterestId: string | null;
    receivedInterestStatus: string | null;
    receivedInterestId: string | null;
  };
}

export function ProfileDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [data, setData] = useState<ProfileDetailsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false);

  const loadDetails = async () => {
    if (!id) return;
    setLoading(true);
    setError(false);
    try {
      const res = await api.get<{ data: ProfileDetailsPayload }>(`/profiles/${id}`);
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

  const handleToggleShortlist = async () => {
    if (!data) return;
    try {
      if (data.interaction.isShortlisted) {
        await api.delete(`/shortlists/${data.profile.userId}`);
        setToast({ type: 'success', text: t('discovery.shortlistRemoved') });
      } else {
        await api.post('/shortlists', { targetUserId: data.profile.userId });
        setToast({ type: 'success', text: t('discovery.shortlistAdded') });
      }
      await loadDetails();
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    }
  };

  const handleSendInterest = async () => {
    if (!data) return;
    try {
      await api.post('/interests', { receiverId: data.profile.userId });
      setToast({ type: 'success', text: t('discovery.interestSent') });
      await loadDetails();
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    }
  };

  const handleBlock = async () => {
    if (!data) return;
    try {
      await api.post('/blocks', { targetUserId: data.profile.userId });
      setBlockConfirmOpen(false);
      navigate('/dashboard/blocks');
    } catch {
      setToast({ type: 'error', text: t('common.errorDescription') });
      setBlockConfirmOpen(false);
    }
  };

  if (loading) return <LoadingSkeleton count={2} />;
  if (error || !data) return <ErrorState onRetry={() => void loadDetails()} />;

  const { profile, horoscope, privateContact, match, interaction } = data;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-2xl bg-[#FAF6F0] border border-[#D4AF37]/40 overflow-hidden flex items-center justify-center shrink-0">
              {profile.photos[0]?.url ? (
                <img
                  src={profile.photos[0].url}
                  alt={profile.matrimonyId}
                  className="w-full h-full object-cover"
                />
              ) : (
                <UserRound className="w-10 h-10 text-[#6B1D2F]/50" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#6B1D2F]">
                  {profile.matrimonyId}
                </span>
                {profile.isVerified && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" /> {t('common.verifiedBadge')}
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-serif font-bold text-[#221F1F]">
                {profile.fullName}
              </h1>
              <p className="text-sm text-[#221F1F]/75">
                {profile.age} {t('common.yrs')} • {profile.heightCm} cm • {profile.religion} /{' '}
                {profile.caste}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={Boolean(interaction.sentInterestStatus === 'PENDING' || interaction.sentInterestStatus === 'ACCEPTED')}
              onClick={() => void handleSendInterest()}
            >
              <Heart className="w-4 h-4" />
              <span>
                {interaction.sentInterestStatus
                  ? interaction.sentInterestStatus
                  : t('discovery.sendInterest')}
              </span>
            </Button>

            <Button variant="outline" size="sm" onClick={() => void handleToggleShortlist()}>
              <Bookmark className="w-4 h-4" />
              <span>
                {interaction.isShortlisted
                  ? t('discovery.shortlisted')
                  : t('discovery.shortlist')}
              </span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setReportOpen(true)}
            >
              <Flag className="w-4 h-4 text-amber-700" />
              <span>{t('discovery.report')}</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setBlockConfirmOpen(true)}
            >
              <Ban className="w-4 h-4 text-red-700" />
              <span>{t('discovery.block')}</span>
            </Button>
          </div>
        </div>

        {/* Photo Gallery */}
        {profile.photos.length > 1 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {profile.photos.map((ph, idx) => (
              <img
                key={idx}
                src={ph.url}
                alt={`${profile.matrimonyId} ${idx + 1}`}
                className="w-full h-32 object-cover rounded-xl border border-[#D4AF37]/30"
              />
            ))}
          </div>
        )}

        {/* Match Breakdown */}
        {match && (
          <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/40 space-y-2 text-sm">
            <div className="flex items-center gap-2 font-serif font-bold text-[#6B1D2F]">
              <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              <span>
                {t('discovery.matchScore')}: {match.matchPercentage}%
              </span>
            </div>
            <p className="text-xs text-[#221F1F]/70">{match.methodologyNote}</p>
            {match.matchedCriteria.length > 0 && (
              <p className="text-xs text-emerald-800">
                <strong>{t('discovery.matchedFactors')}:</strong>{' '}
                {match.matchedCriteria.join(', ')}
              </p>
            )}
            {match.differingCriteria.length > 0 && (
              <p className="text-xs text-amber-800">
                <strong>{t('discovery.differingFactors')}:</strong>{' '}
                {match.differingCriteria.join(', ')}
              </p>
            )}
          </div>
        )}

        {/* Details Grid */}
        <div className="grid sm:grid-cols-2 gap-6 text-sm">
          <div className="space-y-2">
            <h2 className="font-serif font-bold text-[#6B1D2F]">{t('reg.steps.s3')}</h2>
            <p>
              <strong>{t('reg.qualification')}:</strong> {profile.education}
            </p>
            <p>
              <strong>{t('reg.occupation')}:</strong> {profile.occupation}
            </p>
            {profile.company && (
              <p>
                <strong>{t('reg.company')}:</strong> {profile.company}
              </p>
            )}
            <p>
              <strong>{t('reg.city')}:</strong> {profile.currentLocation.city},{' '}
              {profile.currentLocation.state}
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="font-serif font-bold text-[#6B1D2F]">{t('reg.steps.s4')}</h2>
            <p>
              <strong>{t('reg.fatherOccupation')}:</strong>{' '}
              {profile.familyDetails?.fatherOccupation ?? '-'}
            </p>
            <p>
              <strong>{t('reg.motherOccupation')}:</strong>{' '}
              {profile.familyDetails?.motherOccupation ?? '-'}
            </p>
            <p>
              <strong>{t('reg.nativeDistrict')}:</strong> {profile.nativeDistrict}
            </p>
          </div>
        </div>

        {profile.aboutMe && (
          <div className="text-sm space-y-1">
            <h2 className="font-serif font-bold text-[#6B1D2F]">{t('dash.profile.aboutMe')}</h2>
            <p className="text-[#221F1F]/80">{profile.aboutMe}</p>
          </div>
        )}

        {horoscope && (
          <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/30 text-sm space-y-1">
            <h2 className="font-serif font-bold text-[#6B1D2F]">{t('reg.steps.s5')}</h2>
            <p>
              {t(`horoscope.rasis.${horoscope.rasi}`)} •{' '}
              {t(`horoscope.nakshatras.${horoscope.nakshatra}`)}
            </p>
            <p>{t(`horoscope.doshams.${horoscope.dosham}`)}</p>
          </div>
        )}

        {privateContact && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm space-y-1">
            <h2 className="font-serif font-bold text-emerald-900">
              {t('discovery.authorizedContact')}
            </h2>
            <p>Email: {privateContact.primaryEmail}</p>
            <p>Mobile: {privateContact.primaryMobile}</p>
          </div>
        )}
      </div>

      <ReportProfileDialog
        isOpen={reportOpen}
        reportedUserId={profile.userId}
        onClose={() => setReportOpen(false)}
        onReported={(msg) => setToast({ type: 'success', text: msg })}
      />

      <ConfirmDialog
        isOpen={blockConfirmOpen}
        title={t('discovery.blockTitle')}
        description={t('discovery.blockConfirm')}
        confirmLabel={t('dash.confirm')}
        cancelLabel={t('dash.cancel')}
        onConfirm={() => void handleBlock()}
        onCancel={() => setBlockConfirmOpen(false)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
