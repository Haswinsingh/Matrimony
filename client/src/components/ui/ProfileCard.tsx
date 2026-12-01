import { Briefcase, GraduationCap, MapPin, ShieldCheck, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from './Button';

export interface ProfileCardData {
  id: string;
  matrimonyId: string;
  age: number;
  heightLabel: string;
  education: string;
  occupation: string;
  location: string;
  community: string;
  isVerified?: boolean;
  isIllustrative?: boolean;
}

export function ProfileCard({ profile }: { profile: ProfileCardData }) {
  const { t } = useTranslation();

  return (
    <article className="glass-card glass-card-hover rounded-[24px] overflow-hidden flex flex-col">
      <div className="relative bg-gradient-to-br from-[#8B2452] via-[#731D43] to-[#4A122E] p-6 flex items-center justify-between text-white overflow-hidden">
        <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-[#D9A441]/20 blur-xl pointer-events-none" />
        <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/35 flex items-center justify-center shadow-inner">
          <UserRound className="w-7 h-7 text-[#D9A441]" />
        </div>
        <div className="text-right space-y-1.5 relative z-10">
          <span className="inline-block text-xs font-semibold tracking-wider uppercase text-[#F4D078]">
            {profile.matrimonyId}
          </span>
          <div className="flex items-center justify-end gap-1.5 flex-wrap">
            {profile.isVerified && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-200/30 text-emerald-50 text-[11px] font-medium backdrop-blur-sm">
                <ShieldCheck className="w-3 h-3" />
                {t('common.verifiedBadge')}
              </span>
            )}
            {profile.isIllustrative && (
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-white/90 text-[11px] backdrop-blur-sm">
                {t('common.sampleBadge')}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-4">
        <div className="space-y-3 text-sm text-[#25212A]">
          <div className="flex items-center justify-between gap-2 font-semibold text-base">
            <span>
              {profile.age} {t('common.yrs')} • {profile.heightLabel}
            </span>
            <span className="text-xs font-semibold text-[#8B2452] bg-[#8B2452]/10 px-2.5 py-1 rounded-full border border-[#8B2452]/15">
              {profile.community}
            </span>
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-2.5 text-[#77717D]">
              <GraduationCap className="w-4 h-4 text-[#8B2452] shrink-0" />
              <span className="text-[#25212A]/85 truncate">{profile.education}</span>
            </div>
            <div className="flex items-center gap-2.5 text-[#77717D]">
              <Briefcase className="w-4 h-4 text-[#8B2452] shrink-0" />
              <span className="text-[#25212A]/85 truncate">{profile.occupation}</span>
            </div>
            <div className="flex items-center gap-2.5 text-[#77717D]">
              <MapPin className="w-4 h-4 text-[#8B2452] shrink-0" />
              <span className="text-[#25212A]/85 truncate">{profile.location}</span>
            </div>
          </div>
        </div>

        <Link to="/register" className="block pt-1">
          <Button variant="outline" size="sm" className="w-full">
            {t('common.getStarted')}
          </Button>
        </Link>
      </div>
    </article>
  );
}
