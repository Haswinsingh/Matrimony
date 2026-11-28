import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { CheckCircle2, Info, Sparkles, XCircle } from 'lucide-react';
import type { MemberDiscoveryProfile } from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { SAMPLE_PROFILES } from '@/data/sampleData';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState, SampleDataBanner } from '@/components/ui/StateBlocks';

interface RecommendationItem {
  profile: MemberDiscoveryProfile;
  preferenceMatchPercent: number | null;
  matchedCriteria: string[];
  unmatchedCriteria: string[];
}

interface RecommendationsResponse {
  items: RecommendationItem[];
  poruthamRulesConfigured: boolean;
  missingBusinessRulesNote: string | null;
  disclaimer: string;
}

export const RecommendedMatchesPage: React.FC = () => {
  const { t } = useI18n();
  const { isFirebaseConfigured } = useAuth();
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<RecommendationsResponse | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !functions) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const fn = httpsCallable<unknown, RecommendationsResponse>(
          functions,
          'getRecommendedProfiles'
        );
        const res = await fn({ limit: 10 });
        setData(res.data);
      } catch (err) {
        setErrorMsg(mapFirebaseAuthError(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [isFirebaseConfigured]);

  return (
    <div className="space-y-6">
      <div>
        {!isFirebaseConfigured && <Badge variant="gold">{t.common.sampleBadge}</Badge>}
        <h1 className="mt-1 font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
          {t.member.recommendedMatches}
        </h1>
        <p className="text-sm text-charcoal-muted dark:text-stone-400">
          Preference-based partner recommendations with transparent criteria breakdown.
        </p>
      </div>

      <SampleDataBanner message={data?.disclaimer ?? t.common.disclaimerHoroscope} />
      {data?.missingBusinessRulesNote && <SampleDataBanner message={data.missingBusinessRulesNote} />}
      {errorMsg && <ErrorState message={errorMsg} />}

      {loading ? (
        <LoadingState label="Evaluating preference alignment..." />
      ) : isFirebaseConfigured ? (
        !data || data.items.length === 0 ? (
          <EmptyState
            title="No approved recommendations available yet"
            description="Recommendations populate from approved, discoverable profiles aligned with your Partner Preferences."
          />
        ) : (
          <div className="space-y-4">
            {data.items.map((item) => (
              <Card key={item.profile.uid} className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Badge variant="maroon">{item.profile.matrimonyId}</Badge>
                    <h2 className="mt-1 font-serif text-xl font-bold">{item.profile.fullName}</h2>
                    <p className="text-xs text-charcoal-muted dark:text-stone-400">
                      {item.profile.age} yrs • {item.profile.qualification} • {item.profile.nativeDistrict} • {item.profile.rasi} / {item.profile.nakshatra}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {item.preferenceMatchPercent !== null && (
                      <span className="inline-flex items-center gap-1.5 rounded-2xl bg-gold-50 dark:bg-gold-700/20 border border-gold-300 px-3.5 py-2 font-serif text-xl font-bold text-maroon-700 dark:text-gold-300">
                        <Sparkles className="h-4 w-4 text-gold-500" />
                        {item.preferenceMatchPercent}%
                      </span>
                    )}
                    <Link to={`/member/profile/${item.profile.uid}`}>
                      <Button size="sm">{t.common.viewProfile}</Button>
                    </Link>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 p-3 space-y-1.5">
                    <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                      Matched Preferences
                    </p>
                    {item.matchedCriteria.length === 0 ? (
                      <p className="text-charcoal-light">No preference criteria configured yet.</p>
                    ) : (
                      item.matchedCriteria.map((c) => (
                        <p key={c} className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> {c}
                        </p>
                      ))
                    )}
                  </div>

                  <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-1.5">
                    <p className="font-semibold text-amber-800 dark:text-amber-300">
                      Unmatched / Notes
                    </p>
                    {item.unmatchedCriteria.length === 0 ? (
                      <p className="flex items-center gap-1.5">
                        <Info className="h-3.5 w-3.5 text-amber-600" /> All evaluated preferences aligned.
                      </p>
                    ) : (
                      item.unmatchedCriteria.map((c) => (
                        <p key={c} className="flex items-center gap-1.5">
                          <XCircle className="h-3.5 w-3.5 text-amber-600" /> {c}
                        </p>
                      ))
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-4">
          {SAMPLE_PROFILES.slice(0, 3).map((profile) => (
            <Card key={profile.uid} className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Badge variant="maroon">{profile.matrimonyId}</Badge>
                  <h2 className="mt-1 font-serif text-xl font-bold">{profile.fullName}</h2>
                  <p className="text-xs text-charcoal-muted dark:text-stone-400">
                    {profile.age} yrs • {profile.qualification} • {profile.nativeDistrict} • {profile.rasi} / {profile.nakshatra}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-2xl bg-gold-50 dark:bg-gold-700/20 border border-gold-300 px-3.5 py-2 font-serif text-xl font-bold text-maroon-700 dark:text-gold-300">
                  <Sparkles className="h-4 w-4 text-gold-500" />
                  {profile.compatibilityScore}%
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
