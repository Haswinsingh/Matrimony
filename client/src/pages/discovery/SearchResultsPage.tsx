import { Briefcase, GraduationCap, MapPin, ShieldCheck, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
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
  onPageChange: (page: number) => void;
}

export function SearchResultsPage({
  items,
  loading,
  page,
  totalPages,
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
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((p) => {
          const primaryPhoto = p.photos.find((ph) => ph.isPrimary)?.url ?? p.photos[0]?.url;
          return (
            <article
              key={p.id}
              className="bg-white rounded-2xl border border-[#D4AF37]/30 shadow-sm overflow-hidden flex flex-col"
            >
              <div className="h-44 bg-[#FAF6F0] relative flex items-center justify-center">
                {primaryPhoto ? (
                  <img
                    src={primaryPhoto}
                    alt={p.matrimonyId}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <UserRound className="w-12 h-12 text-[#6B1D2F]/40" />
                )}
                <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-[#6B1D2F] text-white text-[11px] font-semibold">
                  {p.matrimonyId}
                </span>
                {p.isVerified && (
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[11px]">
                    <ShieldCheck className="w-3 h-3" /> {t('common.verifiedBadge')}
                  </span>
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-3 text-sm">
                <div className="space-y-1.5">
                  <h3 className="font-serif font-bold text-base text-[#221F1F]">
                    {p.fullName} • {p.age} {t('common.yrs')}
                  </h3>
                  <p className="text-xs text-[#6B1D2F] font-medium">
                    {p.heightCm} cm • {p.religion} / {p.caste}
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-[#221F1F]/75">
                    <GraduationCap className="w-3.5 h-3.5 text-[#6B1D2F]" />
                    <span className="truncate">{p.education}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[#221F1F]/75">
                    <Briefcase className="w-3.5 h-3.5 text-[#6B1D2F]" />
                    <span className="truncate">{p.occupation}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[#221F1F]/75">
                    <MapPin className="w-3.5 h-3.5 text-[#6B1D2F]" />
                    <span className="truncate">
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

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            {t('reg.previous')}
          </Button>
          <span className="text-sm font-medium text-[#221F1F]">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            {t('reg.next')}
          </Button>
        </div>
      )}
    </div>
  );
}
