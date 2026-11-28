import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import {
  Bell,
  Compass,
  Heart,
  MessageSquareHeart,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { MemberDiscoveryProfile, PublicProfileDocument } from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { useI18n } from '@/i18n/I18nContext';
import { SAMPLE_PROFILES } from '@/data/sampleData';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ProfileCard } from '@/components/ui/ProfileCard';
import { EmptyState, ErrorState, LoadingState, SampleDataBanner } from '@/components/ui/StateBlocks';

export const MemberOverviewPage: React.FC = () => {
  const { lang, t } = useI18n();
  const { isFirebaseConfigured, user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [myProfile, setMyProfile] = useState<PublicProfileDocument | null>(null);
  const [recommended, setRecommended] = useState<MemberDiscoveryProfile[]>([]);
  const [shortlistedCount, setShortlistedCount] = useState<number>(0);
  const [pendingRequestsCount, setPendingRequestsCount] = useState<number>(0);
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);

  const loadOverview = useCallback(async () => {
    if (!isFirebaseConfigured || !functions || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const myProfileFn = httpsCallable<unknown, { profile: PublicProfileDocument | null }>(
        functions,
        'getMyProfile'
      );
      const shortlistFn = httpsCallable<unknown, { items: MemberDiscoveryProfile[] }>(
        functions,
        'getShortlistedProfiles'
      );
      const incomingFn = httpsCallable<unknown, { items: unknown[]; totalCount: number }>(
        functions,
        'getIncomingContactRequests'
      );
      const unreadFn = httpsCallable<unknown, { unreadCount: number }>(
        functions,
        'getUnreadNotificationCount'
      );

      const profileRes = await myProfileFn({});
      const prof = profileRes.data.profile;
      setMyProfile(prof);

      const [shortRes, reqRes, unreadRes] = await Promise.all([
        shortlistFn({}).catch(() => ({ data: { items: [] as MemberDiscoveryProfile[] } })),
        incomingFn({ status: 'PENDING', limit: 20, offset: 0 }).catch(() => ({
          data: { items: [], totalCount: 0 },
        })),
        unreadFn({}).catch(() => ({ data: { unreadCount: 0 } })),
      ]);

      setShortlistedCount(shortRes.data.items.length);
      setPendingRequestsCount(reqRes.data.totalCount ?? reqRes.data.items.length);
      setUnreadNotifications(unreadRes.data.unreadCount ?? 0);

      if (prof?.status === 'APPROVED') {
        const recFn = httpsCallable<
          unknown,
          { items: Array<{ profile: MemberDiscoveryProfile }> }
        >(functions, 'getRecommendedProfiles');
        const recRes = await recFn({ limit: 3 }).catch(() => ({ data: { items: [] } }));
        setRecommended(recRes.data.items.map((x) => x.profile));
      } else {
        setRecommended([]);
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [isFirebaseConfigured, user]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (loading) {
    return (
      <LoadingState
        label={lang === 'ta' ? 'உறுப்பினர் விவரங்கள் ஏற்றப்படுகின்றன...' : 'Loading member dashboard...'}
      />
    );
  }

  const profileStatusLabel = isFirebaseConfigured
    ? myProfile?.status ?? 'NOT_STARTED'
    : 'DRAFT / PREVIEW';

  const statusBadgeVariant =
    myProfile?.status === 'APPROVED'
      ? ('green' as const)
      : myProfile?.status === 'REJECTED' || myProfile?.status === 'SUSPENDED'
        ? ('red' as const)
        : ('amber' as const);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          {!isFirebaseConfigured && <Badge variant="gold">{t.common.sampleBadge}</Badge>}
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-maroon-700 dark:text-gold-300">
            {t.member.dashboardTitle}
          </h1>
          <p className="text-sm text-charcoal-muted dark:text-stone-400">
            {lang === 'ta'
              ? 'உங்கள் சுயவிவரம், ஜாதகப் பொருத்தம், தொடர்பு கோரிக்கைகள் மற்றும் தனியுரிமையை நிர்வகிக்கவும்.'
              : 'Manage your profile, horoscope matches, shortlisted profiles, and contact privacy settings.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isFirebaseConfigured && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => void loadOverview()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              {lang === 'ta' ? 'புதுப்பி' : 'Refresh'}
            </Button>
          )}
          <Link to={!myProfile || myProfile.status !== 'APPROVED' ? '/register' : '/member/edit-profile'}>
            <Button variant="secondary" size="sm">
              {!myProfile || myProfile.status === 'DRAFT' || myProfile.status === 'PENDING_PAYMENT'
                ? lang === 'ta'
                  ? 'பதிவை நிறைவு செய்க'
                  : 'Complete Registration Wizard'
                : t.member.editProfile}
            </Button>
          </Link>
        </div>
      </div>

      {!isFirebaseConfigured && (
        <SampleDataBanner
          message={
            lang === 'ta'
              ? 'மாதிரி முன்னோட்ட நிலை: நேரடி டாஷ்போர்டு எண்ணிக்கைகளுக்கு Firebase (.env.local) இணைக்கவும்.'
              : 'Preview Mode: Sample metrics and cards are shown only because Firebase is not configured.'
          }
        />
      )}

      {errorMsg && (
        <ErrorState
          message={errorMsg}
          onRetry={() => void loadOverview()}
          retryLabel={lang === 'ta' ? 'மீண்டும் முயற்சி செய்' : 'Retry'}
        />
      )}

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-charcoal-light">
              {lang === 'ta' ? 'சுயவிவர நிலை' : 'Profile Status'}
            </span>
            <ShieldCheck className="h-4 w-4 text-maroon-700 dark:text-gold-400" />
          </div>
          <Badge variant={statusBadgeVariant}>{profileStatusLabel}</Badge>
          <p className="text-xs text-charcoal-muted dark:text-stone-400">
            {myProfile?.matrimonyId
              ? `Matrimony ID: ${myProfile.matrimonyId}`
              : lang === 'ta'
                ? '₹100 கட்டண சரிபார்ப்பிற்குப் பிறகு வரன் எண் வழங்கப்படும்.'
                : 'Matrimony ID assigned upon ₹100 payment verification.'}
          </p>
        </Card>

        <Card className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-charcoal-light">
              {t.member.recommendedMatches}
            </span>
            <Sparkles className="h-4 w-4 text-gold-500" />
          </div>
          <p className="font-serif text-2xl font-bold">
            {isFirebaseConfigured ? recommended.length : 3}
          </p>
          <Link to="/member/matches" className="text-xs text-maroon-700 dark:text-gold-300 hover:underline">
            {lang === 'ta' ? 'பொருத்த விவரம் பார்க்க →' : 'View compatibility breakdown →'}
          </Link>
        </Card>

        <Card className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-charcoal-light">
              {t.member.shortlisted}
            </span>
            <Heart className="h-4 w-4 text-maroon-700 dark:text-gold-400" />
          </div>
          <p className="font-serif text-2xl font-bold">
            {isFirebaseConfigured ? shortlistedCount : 2}
          </p>
          <Link to="/member/shortlisted" className="text-xs text-maroon-700 dark:text-gold-300 hover:underline">
            {lang === 'ta' ? 'விரும்பிய வரன்கள் →' : 'Review favourites →'}
          </Link>
        </Card>

        <Card className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-charcoal-light">
              {lang === 'ta' ? 'நிலுவை கோரிக்கைகள்' : 'Pending Requests'}
            </span>
            <MessageSquareHeart className="h-4 w-4 text-maroon-700 dark:text-gold-400" />
          </div>
          <p className="font-serif text-2xl font-bold">
            {isFirebaseConfigured ? pendingRequestsCount : 1}
          </p>
          <Link to="/member/requests" className="text-xs text-maroon-700 dark:text-gold-300 hover:underline">
            {lang === 'ta' ? 'தொடர்பு தனியுரிமை →' : 'Manage contact privacy →'}
          </Link>
        </Card>
      </div>

      {/* Live Recommendations OR Pending Status Notice OR Sample Preview */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300">
            {isFirebaseConfigured
              ? t.member.recommendedMatches
              : lang === 'ta'
                ? 'சமீபத்தில் பார்த்தவை (மாதிரி)'
                : 'Featured Profiles (Preview Layout)'}
          </h2>
          <div className="flex items-center gap-4">
            <Link
              to="/member/horoscope-match"
              className="inline-flex items-center gap-1 text-xs font-medium text-maroon-700 dark:text-gold-300 hover:underline"
            >
              <Compass className="h-3.5 w-3.5" />
              {t.member.horoscopeMatching}
            </Link>
            <Link
              to="/member/notifications"
              className="inline-flex items-center gap-1 text-xs font-medium text-maroon-700 dark:text-gold-300 hover:underline"
            >
              <Bell className="h-3.5 w-3.5" />
              {t.member.notifications}
              {isFirebaseConfigured && unreadNotifications > 0 ? ` (${unreadNotifications})` : ''}
            </Link>
          </div>
        </div>

        {isFirebaseConfigured ? (
          myProfile?.status !== 'APPROVED' ? (
            <EmptyState
              title={
                myProfile?.status === 'PENDING_APPROVAL'
                  ? lang === 'ta'
                    ? 'உங்கள் சுயவிவரம் நிர்வாக சரிபார்ப்பில் உள்ளது'
                    : 'Profile Pending Moderator Approval'
                  : lang === 'ta'
                    ? 'பரிந்துரைகளைப் பார்க்க பதிவை நிறைவு செய்யுங்கள்'
                    : 'Complete Verification to Unlock Member Recommendations'
              }
              description={
                myProfile?.rejectionReason
                  ? `Moderator feedback: ${myProfile.rejectionReason}`
                  : lang === 'ta'
                    ? 'நிர்வாக ஒப்புதலுக்குப் பிறகு அங்கீகரிக்கப்பட்ட வரன்கள் இங்கு தோன்றும்.'
                    : 'Once your ₹100 registration payment is verified and approved by an administrator, compatible matches appear here.'
              }
              action={
                <Link to="/register">
                  <Button size="sm">
                    {lang === 'ta' ? 'பதிவு நிலைக்குச் செல்' : 'Open Registration Wizard'}
                  </Button>
                </Link>
              }
            />
          ) : recommended.length === 0 ? (
            <EmptyState
              title={lang === 'ta' ? 'புதிய பரிந்துரைகள் எதுவும் இல்லை' : 'No recommendations available yet'}
              description={
                lang === 'ta'
                  ? 'மணமகள் / மணமகன் தேடலில் அனைத்து அங்கீகரிக்கப்பட்ட வரன்களையும் பார்க்கலாம்.'
                  : 'Explore Bride or Groom Search to filter across all approved members.'
              }
              action={
                <Link to="/member/search">
                  <Button size="sm" variant="outline">{t.common.search}</Button>
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {recommended.map((p) => (
                <ProfileCard
                  key={p.uid}
                  profile={p}
                  onViewProfile={(prof) => navigate(`/member/profile/${prof.uid}`)}
                />
              ))}
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {SAMPLE_PROFILES.slice(0, 3).map((p) => (
              <ProfileCard
                key={p.uid}
                profile={p}
                onViewProfile={(prof) => navigate(`/member/profile/${prof.uid}`)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
