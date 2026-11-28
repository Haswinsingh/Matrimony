import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { Compass, Lock, Stars, UserPen } from 'lucide-react';
import type { HoroscopeDetailsDocument, PublicProfileDocument } from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ErrorState, LoadingState } from '@/components/ui/StateBlocks';
import {
  SouthIndianChart,
  createEmptyHoroscopeHouses,
} from '@/components/horoscope/SouthIndianChart';
import { useI18n } from '@/i18n/I18nContext';

export const MyProfilePage: React.FC = () => {
  const { t } = useI18n();
  const { isFirebaseConfigured, user } = useAuth();
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [profile, setProfile] = useState<PublicProfileDocument | null>(null);
  const [horoscope, setHoroscope] = useState<HoroscopeDetailsDocument | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !functions || !user) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const profFn = httpsCallable<unknown, { profile: PublicProfileDocument | null }>(
          functions,
          'getMyProfile'
        );
        const horoFn = httpsCallable<unknown, { details: HoroscopeDetailsDocument | null }>(
          functions,
          'getMyHoroscopeDetails'
        );
        const [pRes, hRes] = await Promise.all([profFn({}), horoFn({})]);
        setProfile(pRes.data.profile);
        setHoroscope(hRes.data.details);
      } catch (err) {
        setErrorMsg(mapFirebaseAuthError(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [isFirebaseConfigured, user]);

  const sampleRasi = createEmptyHoroscopeHouses().map((h) =>
    h.houseIndex === 2
      ? { ...h, planets: ['Moo', 'Jup'] }
      : h.houseIndex === 5
        ? { ...h, planets: ['Lag', 'Sun'] }
        : h
  );

  const sampleNavamsam = createEmptyHoroscopeHouses().map((h) =>
    h.houseIndex === 1
      ? { ...h, planets: ['Lag', 'Ven'] }
      : h.houseIndex === 7
        ? { ...h, planets: ['Sat'] }
        : h
  );

  if (loading) return <LoadingState label="Loading your profile and horoscope..." />;

  const displayRasi = isFirebaseConfigured ? horoscope?.rasiChart ?? createEmptyHoroscopeHouses() : sampleRasi;
  const displayNavamsam = isFirebaseConfigured ? horoscope?.navamsamChart ?? createEmptyHoroscopeHouses() : sampleNavamsam;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {!isFirebaseConfigured && <Badge variant="gold">{t.common.sampleBadge}</Badge>}
          <h1 className="mt-1 font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
            {t.member.myProfile}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/member/horoscope">
            <Button variant="outline" size="sm" leftIcon={<Stars className="h-4 w-4" />}>
              {t.member.horoscopeDetails}
            </Button>
          </Link>
          <Link to="/member/horoscope-match">
            <Button variant="outline" size="sm" leftIcon={<Compass className="h-4 w-4" />}>
              {t.member.horoscopeMatching}
            </Button>
          </Link>
          <Link to="/member/edit-profile">
            <Button variant="primary" size="sm" leftIcon={<UserPen className="h-4 w-4" />}>
              {t.member.editProfile}
            </Button>
          </Link>
        </div>
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}

      <Card className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="space-y-2">
          {profile?.mainPhotoUrl ? (
            <img
              src={profile.mainPhotoUrl}
              alt={profile.fullName}
              loading="lazy"
              decoding="async"
              className="h-24 w-24 rounded-2xl object-cover border-2 border-gold-400"
            />
          ) : (
            <div className="h-20 w-20 rounded-2xl maroon-gradient text-gold-300 font-serif text-3xl font-bold flex items-center justify-center">
              {(profile?.fullName ?? 'M').charAt(0)}
            </div>
          )}
          <h2 className="font-serif text-xl font-bold">
            {isFirebaseConfigured ? profile?.fullName ?? 'Complete Registration' : 'Member Preview Profile'}
          </h2>
          <p className="text-xs text-charcoal-light">
            Matrimony ID: {isFirebaseConfigured ? profile?.matrimonyId ?? 'Pending Payment Verification' : 'Pending ₹100 Verification'}
          </p>
          <Badge variant={profile?.status === 'APPROVED' ? 'green' : 'amber'}>
            {isFirebaseConfigured ? profile?.status ?? 'DRAFT' : 'DRAFT'}
          </Badge>
        </div>

        <div className="space-y-1.5 text-sm">
          <h3 className="font-semibold text-maroon-700 dark:text-gold-300">Career &amp; Horoscope Summary</h3>
          <p>
            <strong>Qualification:</strong>{' '}
            {isFirebaseConfigured ? profile?.qualification || '—' : 'M.E. Computer Science'}
          </p>
          <p>
            <strong>Occupation:</strong>{' '}
            {isFirebaseConfigured ? profile?.occupation || '—' : 'Software Architect'}
          </p>
          <p>
            <strong>Rasi / Nakshatra:</strong>{' '}
            {isFirebaseConfigured
              ? `${horoscope?.rasi || profile?.rasi || '—'} • ${horoscope?.nakshatra || profile?.nakshatra || '—'}`
              : 'Mithunam • Thiruvathirai'}
          </p>
        </div>

        <div className="space-y-1.5 text-sm">
          <h3 className="font-semibold text-maroon-700 dark:text-gold-300">Private PII Protection</h3>
          <p className="inline-flex items-center gap-1.5 text-xs text-charcoal-muted dark:text-stone-400">
            <Lock className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            Mobile, email, birth time/place, and family address are stored privately and never exposed in search or match reports.
          </p>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SouthIndianChart
          title={t.horoscope.rasiChartTitle}
          subtitle={
            isFirebaseConfigured
              ? `${horoscope?.rasi || profile?.rasi || 'Rasi'} • ${horoscope?.nakshatra || profile?.nakshatra || 'Nakshatra'}`
              : 'Sample Rasi Chart'
          }
          houses={displayRasi}
        />
        <SouthIndianChart
          title={t.horoscope.navamsamChartTitle}
          subtitle={
            isFirebaseConfigured ? `Lagnam: ${horoscope?.lagnam || profile?.lagnam || '—'}` : 'Sample Navamsam Chart'
          }
          houses={displayNavamsam}
        />
      </div>
    </div>
  );
};
