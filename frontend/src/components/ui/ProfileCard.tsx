import React from 'react';
import { Briefcase, GraduationCap, Heart, Lock, MapPin, PhoneCall, ShieldCheck, Sparkles } from 'lucide-react';
import type { MemberDiscoveryProfile } from '@shared/types/domain';
import type { SampleProfileCardData } from '@/data/sampleData';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { useI18n } from '@/i18n/I18nContext';

export type DiscoveryCardProfile =
  | (MemberDiscoveryProfile & { isSamplePreview?: false; compatibilityScore?: number })
  | SampleProfileCardData;

interface ProfileCardProps {
  profile: DiscoveryCardProfile;
  shortlisted?: boolean;
  contactRequested?: boolean;
  onToggleShortlist?: (uid: string) => void;
  onSendContactRequest?: (uid: string) => void;
  onViewProfile?: (profile: DiscoveryCardProfile) => void;
}

export const ProfileCard: React.FC<ProfileCardProps> = ({
  profile,
  shortlisted,
  contactRequested,
  onToggleShortlist,
  onSendContactRequest,
  onViewProfile,
}) => {
  const { t } = useI18n();
  const isShortlisted = shortlisted ?? ('shortlisted' in profile ? Boolean(profile.shortlisted) : false);
  const photoUrl = 'mainPhotoUrl' in profile ? profile.mainPhotoUrl : null;
  const nativePlaceText =
    'nativePlace' in profile && profile.nativePlace
      ? `${profile.nativePlace}, ${profile.nativeDistrict}`
      : profile.nativeDistrict;

  return (
    <Card className="overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5">
      <div>
        <div className="relative h-44 bg-gradient-to-br from-maroon-700 via-maroon-800 to-maroon-900 p-4 flex flex-col justify-between text-white">
          <div className="flex items-center justify-between gap-2 z-10">
            <Badge variant="gold" className="bg-white/95 text-maroon-800 border-gold-300">
              {profile.matrimonyId ?? 'Member'}
            </Badge>
            <div className="flex items-center gap-1.5">
              {profile.isVerified && (
                <Badge variant="green" className="bg-emerald-50/95">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {t.common.verified}
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-end justify-between z-10">
            <div className="flex items-center gap-3 min-w-0">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={profile.fullName}
                  loading="lazy"
                  decoding="async"
                  className="h-14 w-14 rounded-2xl border-2 border-gold-400/80 object-cover shrink-0 bg-maroon-900"
                />
              ) : (
                <div className="h-14 w-14 rounded-2xl border-2 border-gold-400/80 bg-maroon-900/80 flex items-center justify-center font-serif text-xl font-bold text-gold-300 shrink-0">
                  {profile.fullName.charAt(0)}
                </div>
              )}
              <div className="min-w-0">
                <h3 className="font-serif text-lg font-semibold leading-tight truncate">
                  {profile.fullName}
                </h3>
                <p className="text-xs text-gold-200 mt-0.5">
                  {profile.age} yrs • {profile.heightLabel}
                </p>
              </div>
            </div>

            {onToggleShortlist && (
              <button
                type="button"
                aria-label="Shortlist profile"
                onClick={() => onToggleShortlist(profile.uid)}
                className={`rounded-full p-2 transition shrink-0 ${
                  isShortlisted
                    ? 'bg-gold-400 text-maroon-900'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                <Heart className={`h-4 w-4 ${isShortlisted ? 'fill-current' : ''}`} />
              </button>
            )}
          </div>
        </div>

        <div className="p-4 space-y-2.5 text-sm">
          <div className="flex items-center justify-between gap-2">
            {'isSamplePreview' in profile && profile.isSamplePreview ? (
              <Badge variant="neutral">{t.common.sampleBadge}</Badge>
            ) : (
              <span className="text-xs text-charcoal-light truncate">
                {profile.community} • {profile.caste}
              </span>
            )}
            {profile.compatibilityScore !== undefined && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-maroon-700 dark:text-gold-300">
                <Sparkles className="h-3.5 w-3.5 text-gold-500" />
                {profile.compatibilityScore}% Match
              </span>
            )}
          </div>

          <div className="space-y-1.5 text-charcoal-muted dark:text-stone-300">
            <p className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-maroon-700 dark:text-gold-400 shrink-0" />
              <span className="truncate">{profile.qualification}</span>
            </p>
            <p className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-maroon-700 dark:text-gold-400 shrink-0" />
              <span className="truncate">{profile.occupation}</span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-maroon-700 dark:text-gold-400 shrink-0" />
              <span className="truncate">
                {nativePlaceText} • Work: {profile.workLocation}
              </span>
            </p>
          </div>

          {'familyBackground' in profile && profile.familyBackground && (
            <p className="text-xs text-charcoal-light dark:text-stone-400 line-clamp-1">
              {profile.familyBackground}
            </p>
          )}

          <div className="rounded-xl bg-warm-cream/70 dark:bg-stone-800/60 px-3 py-2 text-xs grid grid-cols-2 gap-1.5">
            <div>
              <span className="text-charcoal-light dark:text-stone-400">Rasi:</span>{' '}
              <span className="font-medium text-charcoal dark:text-stone-100">{profile.rasi}</span>
            </div>
            <div>
              <span className="text-charcoal-light dark:text-stone-400">Nakshatra:</span>{' '}
              <span className="font-medium text-charcoal dark:text-stone-100">
                {profile.nakshatra}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2 border-t border-stone-100 dark:border-stone-800">
        <span className="inline-flex items-center gap-1 text-[11px] text-charcoal-light dark:text-stone-400">
          <Lock className="h-3 w-3 shrink-0" />
          Protected
        </span>
        <div className="flex items-center gap-1.5">
          {onSendContactRequest && !profile.isSamplePreview && (
            <Button
              size="sm"
              variant="outline"
              disabled={contactRequested}
              onClick={() => onSendContactRequest(profile.uid)}
              title={contactRequested ? t.search.contactRequested : t.search.requestContact}
            >
              <PhoneCall className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {contactRequested ? t.search.contactRequested : t.search.requestContact}
              </span>
            </Button>
          )}
          <Button size="sm" onClick={() => onViewProfile?.(profile)}>
            {t.common.viewProfile}
          </Button>
        </div>
      </div>
    </Card>
  );
};
