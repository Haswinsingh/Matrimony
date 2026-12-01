import {
  Bookmark,
  Camera,
  CheckCircle2,
  Clock,
  Crown,
  Eye,
  Heart,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  User,
  UserRound,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassBadge, GlassCard, GlassPanel, GlassStatCard } from '../../components/ui/Glass';
import { Input } from '../../components/ui/Input';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Select } from '../../components/ui/Select';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import type { Gender } from '../../types/auth';
import type { MemberSummaryItem } from '../discovery/SearchResultsPage';

interface OverviewProfileData {
  matrimonyId: string;
  fullName: string;
  gender?: Gender;
  profileCompletion: number;
  approvalStatus: string;
  membershipTier: string;
  registrationCompleted: boolean;
  isVerified?: boolean;
  photos: Array<{ url: string; isPrimary: boolean }>;
  privacySettings: {
    profileVisibility: string;
  };
  updatedAt: string;
}

interface DashboardSummaryPayload {
  portalGender: Gender;
  stats: {
    interestsReceivedCount: number;
    interestsSentCount: number;
    acceptedInterestsCount: number;
    shortlistsCount: number;
    unreadNotificationsCount: number;
  };
  recommendedMatches: Array<{
    profile: MemberSummaryItem;
    match: {
      matchPercentage: number;
      matchedCriteria: string[];
    };
  }>;
  recentlyJoinedProfiles: MemberSummaryItem[];
}

export function OverviewPage({ portalGender }: { portalGender?: Gender }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<OverviewProfileData | null>(null);
  const [summary, setSummary] = useState<DashboardSummaryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const effectiveGender = portalGender ?? user?.gender;
  const [quickAgeMin, setQuickAgeMin] = useState('22');
  const [quickAgeMax, setQuickAgeMax] = useState('32');
  const [quickCity, setQuickCity] = useState('');
  const [quickReligion, setQuickReligion] = useState('');

  const loadOverview = async () => {
    setLoading(true);
    setError(false);
    try {
      const profileRes = await api.get<{ data: OverviewProfileData }>('/profiles/me');
      setProfile(profileRes.data.data);

      const summaryEndpoint =
        effectiveGender === 'MALE'
          ? '/dashboard/male'
          : effectiveGender === 'FEMALE'
            ? '/dashboard/female'
            : '/dashboard/summary';

      try {
        const summaryRes = await api.get<{ data: DashboardSummaryPayload }>(summaryEndpoint);
        if (summaryRes?.data?.data?.stats) {
          setSummary(summaryRes.data.data);
        }
      } catch {
        // Optional enrichment if portal summary endpoint is unavailable
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveGender]);

  const handleQuickSearch = (e: FormEvent) => {
    e.preventDefault();
    const targetGender = effectiveGender === 'MALE' ? 'FEMALE' : effectiveGender === 'FEMALE' ? 'MALE' : '';
    const params = new URLSearchParams();
    if (targetGender) params.set('gender', targetGender);
    if (quickAgeMin) params.set('ageMin', quickAgeMin);
    if (quickAgeMax) params.set('ageMax', quickAgeMax);
    if (quickCity.trim()) params.set('city', quickCity.trim());
    if (quickReligion.trim()) params.set('religion', quickReligion.trim());
    navigate(`/dashboard/search?${params.toString()}`);
  };

  if (loading) return <LoadingSkeleton count={3} />;
  if (error || !profile) return <ErrorState onRetry={() => void loadOverview()} />;

  const activePortalGender = summary?.portalGender ?? profile.gender ?? effectiveGender;
  const portalBadgeText =
    activePortalGender === 'MALE'
      ? 'Male Member Portal (Groom)'
      : activePortalGender === 'FEMALE'
        ? 'Female Member Portal (Bride)'
        : 'Member Portal';

  return (
    <div className="space-y-6">
      {/* Welcome & Matchmaking Hero Banner */}
      <div className="glass-brand text-white rounded-[28px] p-6 sm:p-8 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -right-12 -top-12 w-60 h-60 rounded-full bg-[#D6A84F]/25 blur-3xl pointer-events-none"
        />
        <div className="flex flex-wrap items-start justify-between gap-4 relative z-10">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-semibold text-[#F4D078]">
                {portalBadgeText}
              </span>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#F4D078]">
                {t('auth.matrimonyId')}: {profile.matrimonyId}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-serif font-bold">
              {t('auth.welcome')}, {profile.fullName}
            </h1>
            <p className="text-xs sm:text-sm text-white/80">
              {t('dash.overview.lastUpdated')}: {new Date(profile.updatedAt).toLocaleDateString()}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {!profile.registrationCompleted && (
              <Link to="/complete-registration">
                <Button variant="secondary" size="md">
                  {t('reg.resumeButton')}
                </Button>
              </Link>
            )}
            <Link to="/dashboard/search">
              <Button
                variant="outline"
                size="md"
                className="!bg-white/12 !border-white/35 !text-white hover:!bg-white/20"
              >
                <Search className="w-4 h-4" />
                <span>{t('discovery.searchNav')}</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Profile Completion Bar */}
        <div className="mt-6 space-y-2 relative z-10">
          <div className="flex justify-between text-xs font-semibold">
            <span>{t('dash.overview.profileCompletion')}</span>
            <span>{profile.profileCompletion}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#D6A84F] to-[#F7DF9C] transition-all duration-300 rounded-full"
              style={{ width: `${profile.profileCompletion}%` }}
            />
          </div>
        </div>
      </div>

      {/* Real-Data Statistics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <GlassStatCard
          label={t('dash.overview.approvalStatus')}
          value={profile.approvalStatus}
          icon={<ShieldCheck className="w-4 h-4" />}
        />
        <GlassStatCard
          label={t('dash.overview.membership')}
          value={profile.membershipTier}
          icon={<Crown className="w-4 h-4 text-[#D6A84F]" />}
        />
        <GlassStatCard
          label={t('dash.overview.visibility')}
          value={profile.privacySettings?.profileVisibility ?? 'MEMBERS_ONLY'}
          icon={<Eye className="w-4 h-4" />}
        />
        <GlassStatCard
          label={t('discovery.receivedInterests')}
          value={summary?.stats?.interestsReceivedCount ?? 0}
          icon={<Heart className="w-4 h-4" />}
          hint="Pending responses"
        />
        <GlassStatCard
          label={t('discovery.sentInterests')}
          value={summary?.stats?.interestsSentCount ?? 0}
          icon={<Send className="w-4 h-4" />}
          hint={`${summary?.stats?.acceptedInterestsCount ?? 0} mutual accepted`}
        />
        <GlassStatCard
          label={t('dash.nav.shortlists')}
          value={summary?.stats?.shortlistsCount ?? 0}
          icon={<Bookmark className="w-4 h-4" />}
          hint={`${profile.photos.length} / 5 photos uploaded`}
        />
      </div>

      {/* Quick Partner Search */}
      <GlassPanel className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-serif font-bold text-[#8B2452]">
              Quick Partner Search
            </h2>
            <p className="text-xs text-[#77717D]">
              Discover verified {activePortalGender === 'MALE' ? 'Bride' : 'Groom'} matches immediately
            </p>
          </div>
          <Link
            to="/dashboard/search"
            className="text-xs font-semibold text-[#8B2452] hover:underline"
          >
            Open Full Filters →
          </Link>
        </div>

        <form onSubmit={handleQuickSearch} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <Select
            label={t('search.ageFrom')}
            value={quickAgeMin}
            onChange={(e) => setQuickAgeMin(e.target.value)}
            options={Array.from({ length: 23 }, (_, i) => {
              const v = String(18 + i);
              return { value: v, label: v };
            })}
          />
          <Select
            label={t('search.ageTo')}
            value={quickAgeMax}
            onChange={(e) => setQuickAgeMax(e.target.value)}
            options={Array.from({ length: 30 }, (_, i) => {
              const v = String(21 + i);
              return { value: v, label: v };
            })}
          />
          <Input
            label={t('reg.city')}
            placeholder="Chennai, Coimbatore..."
            value={quickCity}
            onChange={(e) => setQuickCity(e.target.value)}
          />
          <Input
            label={t('reg.religion')}
            placeholder="Hindu, Christian..."
            value={quickReligion}
            onChange={(e) => setQuickReligion(e.target.value)}
          />
          <Button type="submit" className="w-full h-[42px]">
            <Search className="w-4 h-4" />
            <span>{t('search.searchButton')}</span>
          </Button>
        </form>
      </GlassPanel>

      {/* Recommended Matches (Actual Backend Data) */}
      {summary && (
        <div className="grid lg:grid-cols-2 gap-6">
          <GlassPanel className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-serif font-bold text-[#8B2452]">
                {t('discovery.matchesNav')}
              </h2>
              <Link
                to="/dashboard/matches"
                className="text-xs font-semibold text-[#8B2452] hover:underline"
              >
                {t('notif.viewAll')}
              </Link>
            </div>

            {summary.recommendedMatches.length === 0 ? (
              <p className="text-sm text-[#77717D]">
                Update your Partner Preferences to unlock tailored recommendations.
              </p>
            ) : (
              <div className="space-y-3">
                {summary.recommendedMatches.map(({ profile: mp, match }) => (
                  <div
                    key={mp.id}
                    className="p-3.5 rounded-2xl glass-subtle flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-[#8B2452]/10 overflow-hidden flex items-center justify-center shrink-0">
                        {mp.photos[0]?.url ? (
                          <img
                            src={mp.photos[0].url}
                            alt={mp.matrimonyId}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <UserRound className="w-5 h-5 text-[#8B2452]/60" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#28232A] truncate">
                          {mp.fullName} • {mp.age} {t('common.yrs')}
                        </p>
                        <p className="text-xs text-[#77717D] truncate">
                          {mp.occupation} • {mp.currentLocation?.city}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <GlassBadge tone="gold">{match.matchPercentage}%</GlassBadge>
                      <Link to={`/dashboard/profile/${mp.id}`}>
                        <Button variant="outline" size="sm">
                          View
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassPanel>

          {/* Recently Joined Profiles (Actual Backend Data) */}
          <GlassPanel className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-serif font-bold text-[#8B2452]">
                {t('home.recentTitle')}
              </h2>
              <Link
                to="/dashboard/search"
                className="text-xs font-semibold text-[#8B2452] hover:underline"
              >
                {t('discovery.searchNav')}
              </Link>
            </div>

            {summary.recentlyJoinedProfiles.length === 0 ? (
              <p className="text-sm text-[#77717D]">
                No newly approved opposite-gender profiles available right now.
              </p>
            ) : (
              <div className="space-y-3">
                {summary.recentlyJoinedProfiles.map((rp) => (
                  <div
                    key={rp.id}
                    className="p-3.5 rounded-2xl glass-subtle flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-[#8B2452]/10 overflow-hidden flex items-center justify-center shrink-0">
                        {rp.photos[0]?.url ? (
                          <img
                            src={rp.photos[0].url}
                            alt={rp.matrimonyId}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <UserRound className="w-5 h-5 text-[#8B2452]/60" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#28232A] truncate">
                          {rp.fullName} • {rp.age} {t('common.yrs')}
                        </p>
                        <p className="text-xs text-[#77717D] truncate">
                          {rp.education} • {rp.currentLocation?.city}
                        </p>
                      </div>
                    </div>
                    <Link to={`/dashboard/profile/${rp.id}`}>
                      <Button variant="outline" size="sm">
                        View
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </GlassPanel>
        </div>
      )}

      {/* Verification Status */}
      <div className="grid sm:grid-cols-2 gap-4">
        <GlassCard className="p-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-[#28232A]">{t('auth.emailVerification')}</p>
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
            <p className="text-sm font-semibold text-[#28232A]">{t('auth.mobileVerification')}</p>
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
        <div className="grid sm:grid-cols-4 gap-3">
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
              <Camera className="w-4 h-4" />
              <span>{t('dash.nav.photos')}</span>
            </Button>
          </Link>
          <Link to="/dashboard/membership">
            <Button variant="outline" className="w-full justify-start">
              <Clock className="w-4 h-4" />
              <span>{t('payments.membershipNav')}</span>
            </Button>
          </Link>
        </div>
      </GlassPanel>
    </div>
  );
}
