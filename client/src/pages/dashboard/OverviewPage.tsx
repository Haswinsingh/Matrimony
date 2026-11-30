import {
  Camera,
  CheckCircle2,
  Clock,
  Crown,
  Eye,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';

interface OverviewProfileData {
  matrimonyId: string;
  fullName: string;
  profileCompletion: number;
  approvalStatus: string;
  membershipTier: string;
  registrationCompleted: boolean;
  photos: Array<{ url: string; isPrimary: boolean }>;
  privacySettings: {
    profileVisibility: string;
  };
  updatedAt: string;
}

export function OverviewPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [profile, setProfile] = useState<OverviewProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadOverview = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get<{ data: OverviewProfileData }>('/profiles/me');
      setProfile(res.data.data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  if (loading) return <LoadingSkeleton count={3} />;
  if (error || !profile) return <ErrorState onRetry={() => void loadOverview()} />;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-[#6B1D2F] to-[#4E1220] text-white rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
              {t('auth.matrimonyId')}: {profile.matrimonyId}
            </p>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold">
              {t('auth.welcome')}, {profile.fullName}
            </h1>
            <p className="text-xs sm:text-sm text-white/80">
              {t('dash.overview.lastUpdated')}: {new Date(profile.updatedAt).toLocaleDateString()}
            </p>
          </div>

          {!profile.registrationCompleted && (
            <Link to="/complete-registration">
              <Button variant="secondary" size="md">
                {t('reg.resumeButton')}
              </Button>
            </Link>
          )}
        </div>

        {/* Profile Completion Bar */}
        <div className="mt-6 space-y-2">
          <div className="flex justify-between text-xs font-medium">
            <span>{t('dash.overview.profileCompletion')}</span>
            <span>{profile.profileCompletion}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full bg-[#D4AF37] transition-all duration-300"
              style={{ width: `${profile.profileCompletion}%` }}
            />
          </div>
        </div>
      </div>

      {/* Status & Statistics Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-5 space-y-2 shadow-sm">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>{t('dash.overview.approvalStatus')}</span>
            <ShieldCheck className="w-4 h-4 text-[#6B1D2F]" />
          </div>
          <p className="text-lg font-serif font-bold text-[#221F1F]">{profile.approvalStatus}</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-5 space-y-2 shadow-sm">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>{t('dash.overview.membership')}</span>
            <Crown className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-lg font-serif font-bold text-[#221F1F]">{profile.membershipTier}</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-5 space-y-2 shadow-sm">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>{t('dash.overview.visibility')}</span>
            <Eye className="w-4 h-4 text-[#6B1D2F]" />
          </div>
          <p className="text-lg font-serif font-bold text-[#221F1F]">
            {profile.privacySettings?.profileVisibility ?? 'MEMBERS_ONLY'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-5 space-y-2 shadow-sm">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>{t('dash.overview.photosCount')}</span>
            <Camera className="w-4 h-4 text-[#6B1D2F]" />
          </div>
          <p className="text-lg font-serif font-bold text-[#221F1F]">{profile.photos.length} / 5</p>
        </div>
      </div>

      {/* Verification Status */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-[#221F1F]">{t('auth.emailVerification')}</p>
            <p className="text-xs text-stone-500">
              {user?.isEmailVerified ? t('auth.verified') : t('auth.pending')}
            </p>
          </div>
          {user?.isEmailVerified ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          ) : (
            <Link to="/verify-account">
              <Button variant="outline" size="sm">
                {t('auth.verifyButton')}
              </Button>
            </Link>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-[#221F1F]">{t('auth.mobileVerification')}</p>
            <p className="text-xs text-stone-500">
              {user?.isMobileVerified ? t('auth.verified') : t('auth.pending')}
            </p>
          </div>
          {user?.isMobileVerified ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          ) : (
            <Link to="/verify-account">
              <Button variant="outline" size="sm">
                {t('auth.verifyButton')}
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-6 space-y-4 shadow-sm">
        <h2 className="text-lg font-serif font-bold text-[#6B1D2F]">
          {t('dash.overview.quickActions')}
        </h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <Link to="/dashboard/profile">
            <Button variant="outline" className="w-full justify-start">
              <User className="w-4 h-4" />
              <span>{t('dash.nav.profile')}</span>
            </Button>
          </Link>
          <Link to="/dashboard/horoscope">
            <Button variant="outline" className="w-full justify-start">
              <Sparkles className="w-4 h-4" />
              <span>{t('dash.nav.horoscope')}</span>
            </Button>
          </Link>
          <Link to="/dashboard/photos">
            <Button variant="outline" className="w-full justify-start">
              <Clock className="w-4 h-4" />
              <span>{t('dash.nav.photos')}</span>
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
