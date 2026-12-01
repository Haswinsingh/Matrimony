import { AxiosError } from 'axios';
import { LayoutGrid, List, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassBadge, GlassFilterPanel } from '../../components/ui/Glass';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { api } from '../../services/api';
import { TAMIL_NAKSHATRAS, TAMIL_RASIS } from '../../validations/registration';
import { SearchResultsPage, type MemberSummaryItem } from './SearchResultsPage';

const INITIAL_FILTERS = {
  gender: '',
  ageMin: '',
  ageMax: '',
  heightMin: '',
  heightMax: '',
  religion: '',
  caste: '',
  motherTongue: '',
  maritalStatus: '',
  education: '',
  occupation: '',
  minIncome: '',
  country: '',
  state: '',
  district: '',
  city: '',
  rasi: '',
  nakshatra: '',
  dosham: '',
  sort: 'newest',
};

type FilterKey = keyof typeof INITIAL_FILTERS;

export function AdvancedSearchPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const initialFromUrl = useMemo(
    () => ({
      ...INITIAL_FILTERS,
      gender: searchParams.get('gender') ?? '',
      ageMin: searchParams.get('ageMin') ?? '',
      ageMax: searchParams.get('ageMax') ?? '',
      maritalStatus: searchParams.get('maritalStatus') ?? '',
      religion: searchParams.get('religion') ?? '',
      caste: searchParams.get('caste') ?? '',
      motherTongue: searchParams.get('motherTongue') ?? '',
      education: searchParams.get('education') ?? '',
      minIncome: searchParams.get('minIncome') ?? '',
      country: searchParams.get('country') ?? '',
      state: searchParams.get('state') ?? '',
      district: searchParams.get('district') ?? '',
      city: searchParams.get('city') ?? '',
    }),
    [searchParams],
  );

  const [filters, setFilters] = useState(initialFromUrl);
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [items, setItems] = useState<MemberSummaryItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [shortlistedIds, setShortlistedIds] = useState<Record<string, boolean>>({});
  const [sentInterestIds, setSentInterestIds] = useState<Record<string, boolean>>({});
  const [actionPendingId, setActionPendingId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const runSearch = async (targetPage = 1, activeFilters = filters) => {
    setLoading(true);
    setError(false);
    try {
      const params: Record<string, string | number> = { page: targetPage, limit: 12 };
      Object.entries(activeFilters).forEach(([key, val]) => {
        if (val !== '') params[key] = val;
      });
      const res = await api.get('/search', { params });
      const list = (res.data.data ?? []) as MemberSummaryItem[];
      setItems(list);
      setPage(res.data.meta?.page ?? targetPage);
      setTotalPages(res.data.meta?.totalPages ?? 1);
      setTotalResults(res.data.meta?.total ?? list.length);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleShortlist = async (item: MemberSummaryItem) => {
    const targetUserId = item.userId ?? item.id;
    setActionPendingId(targetUserId);
    try {
      if (shortlistedIds[targetUserId]) {
        await api.delete(`/shortlists/${targetUserId}`);
        setShortlistedIds((prev) => ({ ...prev, [targetUserId]: false }));
        setToast({ type: 'success', text: `Removed ${item.fullName} from your shortlist` });
      } else {
        await api.post('/shortlists', { targetUserId });
        setShortlistedIds((prev) => ({ ...prev, [targetUserId]: true }));
        setToast({ type: 'success', text: `Added ${item.fullName} to your shortlist` });
      }
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      if (axiosErr.response?.status === 409) {
        setShortlistedIds((prev) => ({ ...prev, [targetUserId]: true }));
      }
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    } finally {
      setActionPendingId(null);
    }
  };

  const handleExpressInterest = async (item: MemberSummaryItem) => {
    const receiverId = item.userId ?? item.id;
    setActionPendingId(receiverId);
    try {
      await api.post('/interests', { receiverId });
      setSentInterestIds((prev) => ({ ...prev, [receiverId]: true }));
      setToast({ type: 'success', text: `Interest sent to ${item.fullName}` });
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      if (axiosErr.response?.status === 409) {
        setSentInterestIds((prev) => ({ ...prev, [receiverId]: true }));
      }
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    } finally {
      setActionPendingId(null);
    }
  };

  useEffect(() => {
    void runSearch(1, initialFromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(1, filters);
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
    void runSearch(1, INITIAL_FILTERS);
  };

  const removeSingleFilter = (key: FilterKey) => {
    const next = { ...filters, [key]: '' };
    setFilters(next);
    void runSearch(1, next);
  };

  const activeChips = (Object.entries(filters) as Array<[FilterKey, string]>).filter(
    ([key, val]) => key !== 'sort' && val !== '',
  );

  return (
    <div className="space-y-6">
      <GlassFilterPanel className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
            {t('discovery.searchTitle')}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl glass-subtle">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'grid' ? 'bg-[#8B2452] text-white' : 'text-[#77717D]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'list' ? 'bg-[#8B2452] text-white' : 'text-[#77717D]'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setFiltersOpen((o) => !o)}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{filtersOpen ? 'Hide Filters' : 'Show Filters'}</span>
            </Button>

            <Button variant="ghost" size="sm" onClick={handleReset}>
              <RotateCcw className="w-4 h-4" />
              <span>{t('discovery.resetFilters')}</span>
            </Button>
          </div>
        </div>

        {activeChips.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {activeChips.map(([key, val]) => (
              <GlassBadge key={key} tone="brand">
                <span>
                  {key}: {val}
                </span>
                <button
                  type="button"
                  onClick={() => removeSingleFilter(key)}
                  aria-label={`Remove ${key}`}
                  className="hover:text-[#25212A] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </GlassBadge>
            ))}
          </div>
        )}

        {filtersOpen && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <Select
                label={t('search.lookingFor')}
                value={filters.gender}
                onChange={(e) => setFilters({ ...filters, gender: e.target.value })}
                options={[
                  { value: '', label: t('discovery.any') },
                  { value: 'FEMALE', label: t('search.bride') },
                  { value: 'MALE', label: t('search.groom') },
                ]}
              />
              <Input
                label={t('search.ageFrom')}
                type="number"
                value={filters.ageMin}
                onChange={(e) => setFilters({ ...filters, ageMin: e.target.value })}
              />
              <Input
                label={t('search.ageTo')}
                type="number"
                value={filters.ageMax}
                onChange={(e) => setFilters({ ...filters, ageMax: e.target.value })}
              />
              <Input
                label="Min Height (cm)"
                type="number"
                value={filters.heightMin}
                onChange={(e) => setFilters({ ...filters, heightMin: e.target.value })}
              />
              <Input
                label="Max Height (cm)"
                type="number"
                value={filters.heightMax}
                onChange={(e) => setFilters({ ...filters, heightMax: e.target.value })}
              />
              <Select
                label={t('reg.maritalStatus')}
                value={filters.maritalStatus}
                onChange={(e) => setFilters({ ...filters, maritalStatus: e.target.value })}
                options={[
                  { value: '', label: t('discovery.any') },
                  { value: 'NEVER_MARRIED', label: t('reg.neverMarried') },
                  { value: 'DIVORCED', label: t('reg.divorced') },
                  { value: 'WIDOWED', label: t('reg.widowed') },
                  { value: 'AWAITING_DIVORCE', label: 'Awaiting Divorce' },
                ]}
              />
              <Input
                label={t('reg.religion')}
                value={filters.religion}
                onChange={(e) => setFilters({ ...filters, religion: e.target.value })}
              />
              <Input
                label={t('reg.caste')}
                value={filters.caste}
                onChange={(e) => setFilters({ ...filters, caste: e.target.value })}
              />
              <Input
                label={t('reg.motherTongue')}
                value={filters.motherTongue}
                onChange={(e) => setFilters({ ...filters, motherTongue: e.target.value })}
              />
              <Input
                label={t('reg.qualification')}
                value={filters.education}
                onChange={(e) => setFilters({ ...filters, education: e.target.value })}
              />
              <Input
                label={t('reg.occupation')}
                value={filters.occupation}
                onChange={(e) => setFilters({ ...filters, occupation: e.target.value })}
              />
              <Input
                label={t('reg.prefMinIncome')}
                type="number"
                value={filters.minIncome}
                onChange={(e) => setFilters({ ...filters, minIncome: e.target.value })}
              />
              <Input
                label="Country"
                value={filters.country}
                onChange={(e) => setFilters({ ...filters, country: e.target.value })}
              />
              <Input
                label={t('reg.state')}
                value={filters.state}
                onChange={(e) => setFilters({ ...filters, state: e.target.value })}
              />
              <Input
                label="Native District"
                value={filters.district}
                onChange={(e) => setFilters({ ...filters, district: e.target.value })}
              />
              <Input
                label={t('reg.city')}
                value={filters.city}
                onChange={(e) => setFilters({ ...filters, city: e.target.value })}
              />
              <Select
                label={t('horoscope.rasi')}
                value={filters.rasi}
                onChange={(e) => setFilters({ ...filters, rasi: e.target.value })}
                options={[
                  { value: '', label: t('discovery.any') },
                  ...TAMIL_RASIS.map((r) => ({ value: r, label: t(`horoscope.rasis.${r}`) })),
                ]}
              />
              <Select
                label={t('horoscope.nakshatra')}
                value={filters.nakshatra}
                onChange={(e) => setFilters({ ...filters, nakshatra: e.target.value })}
                options={[
                  { value: '', label: t('discovery.any') },
                  ...TAMIL_NAKSHATRAS.map((n) => ({
                    value: n,
                    label: t(`horoscope.nakshatras.${n}`),
                  })),
                ]}
              />
              <Select
                label={t('horoscope.dosham')}
                value={filters.dosham}
                onChange={(e) => setFilters({ ...filters, dosham: e.target.value })}
                options={[
                  { value: '', label: t('discovery.any') },
                  { value: 'NONE', label: t('horoscope.doshams.NONE') },
                  { value: 'SEVVAI', label: t('horoscope.doshams.SEVVAI') },
                  { value: 'RAHU_KETU', label: t('horoscope.doshams.RAHU_KETU') },
                ]}
              />
              <Select
                label={t('discovery.sortBy')}
                value={filters.sort}
                onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
                options={[
                  { value: 'newest', label: t('discovery.sortNewest') },
                  { value: 'age_asc', label: t('discovery.sortAgeAsc') },
                  { value: 'age_desc', label: t('discovery.sortAgeDesc') },
                  { value: 'income_desc', label: t('discovery.sortIncomeDesc') },
                ]}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit">
                <Search className="w-4 h-4" />
                <span>{t('search.searchButton')}</span>
              </Button>
            </div>
          </form>
        )}
      </GlassFilterPanel>

      {!loading && !error && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#77717B]">
          <span>
            Showing <strong className="text-[#28232A]">{items.length}</strong> of{' '}
            <strong className="text-[#8B2452]">{totalResults}</strong> matching{' '}
            {totalResults === 1 ? 'profile' : 'profiles'}
          </span>
          <span>
            Page <strong className="text-[#28232A]">{page}</strong> of {totalPages}
          </span>
        </div>
      )}

      {error ? (
        <ErrorState onRetry={() => void runSearch(page, filters)} />
      ) : (
        <SearchResultsPage
          items={items}
          loading={loading}
          page={page}
          totalPages={totalPages}
          viewMode={viewMode}
          shortlistedIds={shortlistedIds}
          sentInterestIds={sentInterestIds}
          actionPendingId={actionPendingId}
          onShortlist={handleShortlist}
          onExpressInterest={handleExpressInterest}
          onPageChange={(nextPage) => void runSearch(nextPage, filters)}
        />
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
