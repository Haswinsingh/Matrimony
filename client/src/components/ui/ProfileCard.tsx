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
    <article className="bg-white rounded-2xl border border-[#D4AF37]/30 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col">
      <div className="bg-gradient-to-br from-[#6B1D2F] to-[#4E1220] p-6 flex items-center justify-between text-white">
        <div className="w-14 h-14 rounded-full bg-white/15 border border-[#D4AF37]/50 flex items-center justify-center">
          <UserRound className="w-7 h-7 text-[#D4AF37]" />
        </div>
        <div className="text-right space-y-1">
          <span className="inline-block text-xs font-semibold tracking-wider uppercase text-[#D4AF37]">
            {profile.matrimonyId}
          </span>
          <div className="flex items-center justify-end gap-1.5">
            {profile.isVerified && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-100 text-[11px] font-medium">
                <ShieldCheck className="w-3 h-3" />
                {t('common.verifiedBadge')}
              </span>
            )}
            {profile.isIllustrative && (
              <span className="inline-block px-2 py-0.5 rounded-full bg-white/15 text-white/90 text-[11px]">
                {t('common.sampleBadge')}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div className="space-y-2.5 text-sm text-[#221F1F]">
          <div className="flex items-center justify-between font-semibold text-base">
            <span>
              {profile.age} {t('common.yrs')} • {profile.heightLabel}
            </span>
            <span className="text-xs font-medium text-[#6B1D2F] bg-[#FAF6F0] px-2.5 py-1 rounded-full border border-[#D4AF37]/30">
              {profile.community}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[#221F1F]/75">
            <GraduationCap className="w-4 h-4 text-[#6B1D2F] shrink-0" />
            <span>{profile.education}</span>
          </div>
          <div className="flex items-center gap-2 text-[#221F1F]/75">
            <Briefcase className="w-4 h-4 text-[#6B1D2F] shrink-0" />
            <span>{profile.occupation}</span>
          </div>
          <div className="flex items-center gap-2 text-[#221F1F]/75">
            <MapPin className="w-4 h-4 text-[#6B1D2F] shrink-0" />
            <span>{profile.location}</span>
          </div>
        </div>

        <Link to="/register" className="block">
          <Button variant="outline" size="sm" className="w-full">
            {t('common.getStarted')}
          </Button>
        </Link>
      </div>
    </article>
  );
}
