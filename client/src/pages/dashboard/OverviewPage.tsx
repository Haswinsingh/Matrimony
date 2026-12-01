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
import { GlassCard, GlassPanel, GlassStatCard } from '../../components/ui/Glass';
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
      <div className="glass-brand text-white rounded-[28px] p-6 sm:p-8 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[#D9A441]/25 blur-3xl pointer-events-none"
        />
        <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F4D078]">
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
        <div className="mt-6 space-y-2 relative z-10">
          <div className="flex justify-between text-xs font-semibold">
            <span>{t('dash.overview.profileCompletion')}</span>
            <span>{profile.profileCompletion}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#D9A441] to-[#F7DF9C] transition-all duration-300 rounded-full"
              style={{ width: `${profile.profileCompletion}%` }}
            />
          </div>
        </div>
      </div>

      {/* Status & Statistics Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassStatCard
          label={t('dash.overview.approvalStatus')}
          value={profile.approvalStatus}
          icon={<ShieldCheck className="w-4 h-4" />}
        />
        <GlassStatCard
          label={t('dash.overview.membership')}
          value={profile.membershipTier}
          icon={<Crown className="w-4 h-4 text-[#D9A441]" />}
        />
        <GlassStatCard
          label={t('dash.overview.visibility')}
          value={profile.privacySettings?.profileVisibility ?? 'MEMBERS_ONLY'}
          icon={<Eye className="w-4 h-4" />}
        />
        <GlassStatCard
          label={t('dash.overview.photosCount')}
          value={`${profile.photos.length} / 5`}
          icon={<Camera className="w-4 h-4" />}
        />
      </div>

      {/* Verification Status */}
      <div className="grid sm:grid-cols-2 gap-4">
        <GlassCard className="p-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-[#25212A]">{t('auth.emailVerification')}</p>
            <p className="text-xs text-[#77717D]">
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
        </GlassCard>

        <GlassCard className="p-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-[#25212A]">{t('auth.mobileVerification')}</p>
            <p className="text-xs text-[#77717D]">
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
        </GlassCard>
      </div>

      {/* Quick Actions */}
      <GlassPanel className="p-6 space-y-4">
        <h2 className="text-lg font-serif font-bold text-[#8B2452]">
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
      </GlassPanel>
    </div>
  );
}
