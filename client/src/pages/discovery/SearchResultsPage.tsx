import {
  Bookmark,
  Briefcase,
  GraduationCap,
  Heart,
  IndianRupee,
  MapPin,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { GlassPagination } from '../../components/ui/Glass';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';

export interface MemberSummaryItem {
  id: string;
  userId?: string;
  matrimonyId: string;
  gender: 'MALE' | 'FEMALE';
  fullName: string;
  age: number;
  heightCm: number;
  religion: string;
  caste: string;
  motherTongue: string;
  nativeDistrict?: string;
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
  horoscopeSummary?: {
    rasi?: string;
    nakshatra?: string;
    dosham?: string;
  };
}

interface SearchResultsPageProps {
  items: MemberSummaryItem[];
  loading: boolean;
  page: number;
  totalPages: number;
  viewMode?: 'grid' | 'list';
  shortlistedIds?: Record<string, boolean>;
  sentInterestIds?: Record<string, boolean>;
  actionPendingId?: string | null;
  onShortlist?: (item: MemberSummaryItem) => void;
  onExpressInterest?: (item: MemberSummaryItem) => void;
  onPageChange: (page: number) => void;
}

function formatIncome(amount: number): string {
  if (!amount || amount <= 0) return '';
  if (amount >= 100000) {
    const lpa = amount / 100000;
    return `₹${Number.isInteger(lpa) ? lpa : lpa.toFixed(1)} LPA`;
  }
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function SearchResultsPage({
  items,
  loading,
  page,
  totalPages,
  viewMode = 'grid',
  shortlistedIds = {},
  sentInterestIds = {},
  actionPendingId = null,
  onShortlist,
  onExpressInterest,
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
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif font-bold text-lg text-[#28232A] leading-snug">
                      {p.fullName} • {p.age} {t('common.yrs')}
                    </h3>
                    {p.membershipTier && p.membershipTier !== 'FREE' && (
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#D6A84F]/15 border border-[#D6A84F]/35 text-[#8B2452] text-[10px] font-bold uppercase tracking-wider">
                        {p.membershipTier}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#8B2452] font-semibold">
                    {p.heightCm} cm • {p.religion}
                    {p.caste ? ` / ${p.caste}` : ''}
                    {p.motherTongue ? ` • ${p.motherTongue}` : ''}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-[#77717B] pt-1">
                    <GraduationCap className="w-3.5 h-3.5 text-[#8B2452] shrink-0" />
                    <span className="truncate text-[#28232A]/85">{p.education}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#77717B]">
                    <Briefcase className="w-3.5 h-3.5 text-[#8B2452] shrink-0" />
                    <span className="truncate text-[#28232A]/85">{p.occupation}</span>
                  </div>
                  {p.annualIncomeInr > 0 && (
                    <div className="flex items-center gap-2 text-xs text-[#77717B]">
                      <IndianRupee className="w-3.5 h-3.5 text-[#8B2452] shrink-0" />
                      <span className="truncate text-[#28232A]/85 font-medium">
                        {formatIncome(p.annualIncomeInr)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-xs text-[#77717B]">
                    <MapPin className="w-3.5 h-3.5 text-[#8B2452] shrink-0" />
                    <span className="truncate text-[#28232A]/85">
                      {[p.currentLocation?.city, p.currentLocation?.state]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  </div>
                  {p.horoscopeSummary?.rasi && (
                    <div className="flex items-center gap-2 text-xs text-[#77717B]">
                      <Sparkles className="w-3.5 h-3.5 text-[#D6A84F] shrink-0" />
                      <span className="truncate text-[#28232A]/85">
                        {p.horoscopeSummary.rasi}
                        {p.horoscopeSummary.nakshatra ? ` • ${p.horoscopeSummary.nakshatra}` : ''}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-2 pt-1">
                  {(onShortlist || onExpressInterest) && (
                    <div className="grid grid-cols-2 gap-2">
                      {onShortlist && (
                        <Button
                          type="button"
                          variant={shortlistedIds[p.userId ?? p.id] ? 'secondary' : 'outline'}
                          size="sm"
                          disabled={actionPendingId === (p.userId ?? p.id)}
                          onClick={() => onShortlist(p)}
                        >
                          <Bookmark className="w-3.5 h-3.5" />
                          <span>
                            {shortlistedIds[p.userId ?? p.id] ? 'Shortlisted' : 'Shortlist'}
                          </span>
                        </Button>
                      )}
                      {onExpressInterest && (
                        <Button
                          type="button"
                          variant={sentInterestIds[p.userId ?? p.id] ? 'outline' : 'primary'}
                          size="sm"
                          disabled={
                            sentInterestIds[p.userId ?? p.id] ||
                            actionPendingId === (p.userId ?? p.id)
                          }
                          onClick={() => onExpressInterest(p)}
                        >
                          <Heart className="w-3.5 h-3.5" />
                          <span>
                            {sentInterestIds[p.userId ?? p.id] ? 'Sent' : 'Interest'}
                          </span>
                        </Button>
                      )}
                    </div>
                  )}

                  <Link to={`/dashboard/profile/${p.id}`} className="block">
                    <Button variant="outline" size="sm" className="w-full">
                      {t('discovery.viewProfile')}
                    </Button>
                  </Link>
                </div>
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
