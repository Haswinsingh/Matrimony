import { Briefcase, GraduationCap, MapPin, ShieldCheck, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { GlassPagination } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';

export interface MemberSummaryItem {
  id: string;
  matrimonyId: string;
  gender: 'MALE' | 'FEMALE';
  fullName: string;
  age: number;
  heightCm: number;
  religion: string;
  caste: string;
  motherTongue: string;
  currentLocation: {
    city: string;
    state: string;
    country: string;
  };
  education: string;
  occupation: string;
  annualIncomeInr: number;
  photos: Array<{ url: string; isPrimary: boolean }>;
  isVerified: boolean;
  membershipTier: string;
}

interface SearchResultsPageProps {
  items: MemberSummaryItem[];
  loading: boolean;
  page: number;
  totalPages: number;
  viewMode?: 'grid' | 'list';
  onPageChange: (page: number) => void;
}

export function SearchResultsPage({
  items,
  loading,
  page,
  totalPages,
  viewMode = 'grid',
  onPageChange,
}: SearchResultsPageProps) {
  const { t } = useTranslation();

  if (loading) return <LoadingSkeleton count={6} />;
  if (items.length === 0) {
    return (
      <EmptyState
        title={t('discovery.noResultsTitle')}
        description={t('discovery.noResultsDesc')}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div
        className={
          viewMode === 'list' ? 'space-y-4' : 'grid sm:grid-cols-2 lg:grid-cols-3 gap-5'
        }
      >
        {items.map((p) => {
          const primaryPhoto = p.photos.find((ph) => ph.isPrimary)?.url ?? p.photos[0]?.url;
          return (
            <article
              key={p.id}
              className={`glass-card glass-card-hover rounded-[24px] overflow-hidden flex ${viewMode === 'list' ? 'flex-col sm:flex-row' : 'flex-col'
                }`}
            >
              <div
                className={`bg-[#8B2452]/5 relative flex items-center justify-center shrink-0 ${viewMode === 'list' ? 'h-48 sm:h-auto sm:w-52' : 'h-48'
                  }`}
              >
                {primaryPhoto ? (
                  <img
                    src={primaryPhoto}
                    alt={p.matrimonyId}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <UserRound className="w-12 h-12 text-[#8B2452]/40" />
                )}
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#8B2452]/90 backdrop-blur-md text-white text-[11px] font-semibold shadow-xs">
                  {p.matrimonyId}
                </span>
                {p.isVerified && (
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600/90 backdrop-blur-md text-white text-[11px] font-medium shadow-xs">
                    <ShieldCheck className="w-3 h-3" /> {t('common.verifiedBadge')}
                  </span>
                )}
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-3.5 text-sm">
                <div className="space-y-1.5">
                  <h3 className="font-serif font-bold text-lg text-[#25212A]">
                    {p.fullName} • {p.age} {t('common.yrs')}
                  </h3>
                  <p className="text-xs text-[#8B2452] font-semibold">
                    {p.heightCm} cm • {p.religion} / {p.caste}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-[#77717D] pt-1">
                    <GraduationCap className="w-3.5 h-3.5 text-[#8B2452] shrink-0" />
                    <span className="truncate text-[#25212A]/85">{p.education}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#77717D]">
                    <Briefcase className="w-3.5 h-3.5 text-[#8B2452] shrink-0" />
                    <span className="truncate text-[#25212A]/85">{p.occupation}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#77717D]">
                    <MapPin className="w-3.5 h-3.5 text-[#8B2452] shrink-0" />
                    <span className="truncate text-[#25212A]/85">
                      {p.currentLocation?.city}, {p.currentLocation?.state}
                    </span>
                  </div>
                </div>

                <Link to={`/dashboard/profile/${p.id}`} className="block">
                  <Button variant="outline" size="sm" className="w-full">
                    {t('discovery.viewProfile')}
                  </Button>
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      <GlassPagination
        page={page}
        totalPages={totalPages}
        prevLabel={t('reg.previous')}
        nextLabel={t('reg.next')}
        onPageChange={onPageChange}
      />
    </div>
  );
}
