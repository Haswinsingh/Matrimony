import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { Filter, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import type { MemberDiscoveryProfile } from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { SAMPLE_PROFILES } from '@/data/sampleData';
import {
  EDUCATION_LEVELS,
  MARITAL_STATUSES,
  TAMIL_DISTRICTS,
  TAMIL_NAKSHATRAS,
  TAMIL_RASIS,
} from '@/lib/constants';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ProfileCard, type DiscoveryCardProfile } from '@/components/ui/ProfileCard';
import { EmptyState, ErrorState } from '@/components/ui/StateBlocks';

interface SearchPageProps {
  defaultLookingFor?: 'BRIDE' | 'GROOM';
}

interface SearchFiltersState {
  lookingFor: 'BRIDE' | 'GROOM';
  matrimonyId: string;
  keyword: string;
  ageMin: string;
  ageMax: string;
  heightMinCm: string;
  heightMaxCm: string;
  maritalStatus: string;
  community: string;
  motherTongue: string;
  nativePlace: string;
  nativeDistrict: string;
  nativeState: string;
  educationLevel: string;
  degree: string;
  employmentType: string;
  occupation: string;
  workLocation: string;
  salaryMinLpa: string;
  salaryMaxLpa: string;
  familyType: string;
  familyStatus: string;
  familyValues: string;
  rasi: string;
  nakshatra: string;
  doshamPreference: string;
  hasHoroscopeDoc: boolean;
  verifiedOnly: boolean;
  withPhotosOnly: boolean;
  recentlyJoinedDays: string;
  recentlyUpdatedDays: string;
  sortBy: 'RECENTLY_JOINED' | 'RECENTLY_UPDATED' | 'AGE_ASC' | 'AGE_DESC';
}

interface SearchProfilesResponse {
  items: MemberDiscoveryProfile[];
  nextCursor: string | null;
  hasMore: boolean;
}

export const SearchPage: React.FC<SearchPageProps> = ({ defaultLookingFor = 'BRIDE' }) => {
  const { t } = useI18n();
  const { isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialFilters = useMemo<SearchFiltersState>(
    () => ({
      lookingFor: defaultLookingFor,
      matrimonyId: '',
      keyword: '',
      ageMin: searchParams.get('minAge') ?? '18',
      ageMax: searchParams.get('maxAge') ?? '45',
      heightMinCm: '140',
      heightMaxCm: '210',
      maritalStatus: '',
      community: '',
      motherTongue: '',
      nativePlace: '',
      nativeDistrict: searchParams.get('district') ?? '',
      nativeState: '',
      educationLevel: '',
      degree: '',
      employmentType: '',
      occupation: '',
      workLocation: '',
      salaryMinLpa: '',
      salaryMaxLpa: '',
      familyType: '',
      familyStatus: '',
      familyValues: '',
      rasi: '',
      nakshatra: '',
      doshamPreference: '',
      hasHoroscopeDoc: false,
      verifiedOnly: false,
      withPhotosOnly: false,
      recentlyJoinedDays: '',
      recentlyUpdatedDays: '',
      sortBy: 'RECENTLY_JOINED',
    }),
    [defaultLookingFor, searchParams]
  );

  const [filters, setFilters] = useState<SearchFiltersState>(initialFilters);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveItems, setLiveItems] = useState<MemberDiscoveryProfile[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [sampleShortlist, setSampleShortlist] = useState<string[]>([]);
  const [requestedUids, setRequestedUids] = useState<string[]>([]);
  const [requestNotice, setRequestNotice] = useState<string | null>(null);

  useEffect(() => {
    setFilters((prev) => ({ ...prev, lookingFor: defaultLookingFor }));
  }, [defaultLookingFor]);

  const buildPayload = useCallback(
    (cursorUid?: string) => ({
      lookingFor: filters.lookingFor,
      matrimonyId: filters.matrimonyId.trim() || undefined,
      keyword: filters.keyword.trim() || undefined,
      ageMin: filters.ageMin ? Number(filters.ageMin) : undefined,
      ageMax: filters.ageMax ? Number(filters.ageMax) : undefined,
      heightMinCm: filters.heightMinCm ? Number(filters.heightMinCm) : undefined,
      heightMaxCm: filters.heightMaxCm ? Number(filters.heightMaxCm) : undefined,
      maritalStatus: filters.maritalStatus || undefined,
      community: filters.community.trim() || undefined,
      motherTongue: filters.motherTongue.trim() || undefined,
      nativePlace: filters.nativePlace.trim() || undefined,
      nativeDistrict: filters.nativeDistrict || undefined,
      nativeState: filters.nativeState.trim() || undefined,
      educationLevel: filters.educationLevel || undefined,
      degree: filters.degree.trim() || undefined,
      employmentType: filters.employmentType || undefined,
      occupation: filters.occupation.trim() || undefined,
      workLocation: filters.workLocation.trim() || undefined,
      salaryMinInr: filters.salaryMinLpa ? Number(filters.salaryMinLpa) * 100000 : undefined,
      salaryMaxInr: filters.salaryMaxLpa ? Number(filters.salaryMaxLpa) * 100000 : undefined,
      familyType: filters.familyType || undefined,
      familyStatus: filters.familyStatus || undefined,
      familyValues: filters.familyValues || undefined,
      rasi: filters.rasi || undefined,
      nakshatra: filters.nakshatra || undefined,
      doshamPreference: filters.doshamPreference || undefined,
      hasHoroscopeDoc: filters.hasHoroscopeDoc ? true : undefined,
      verifiedOnly: filters.verifiedOnly ? true : undefined,
      withPhotosOnly: filters.withPhotosOnly ? true : undefined,
      recentlyJoinedDays: filters.recentlyJoinedDays ? Number(filters.recentlyJoinedDays) : undefined,
      recentlyUpdatedDays: filters.recentlyUpdatedDays ? Number(filters.recentlyUpdatedDays) : undefined,
      sortBy: filters.sortBy,
      limit: 12,
      cursorUid,
    }),
    [filters]
  );

  const runLiveSearch = useCallback(
    async (append = false, cursor?: string) => {
      if (!isFirebaseConfigured || !functions) {
        setLoading(false);
        return;
      }
      if (append) setLoadingMore(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const fn = httpsCallable<unknown, SearchProfilesResponse>(functions, 'searchProfiles');
        const res = await fn(buildPayload(cursor));
        setLiveItems((prev) => (append ? [...prev, ...res.data.items] : res.data.items));
        setNextCursor(res.data.nextCursor);
        setHasMore(res.data.hasMore);
      } catch (err) {
        setErrorMsg(mapFirebaseAuthError(err));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [isFirebaseConfigured, buildPayload]
  );

  useEffect(() => {
    void runLiveSearch(false);
  }, [runLiveSearch]);

  // Sample preview list ONLY when Firebase is NOT configured
  const sampleResults = useMemo(() => {
    if (isFirebaseConfigured) return [];
    const targetGender = filters.lookingFor === 'BRIDE' ? 'FEMALE' : 'MALE';
    const filtered = SAMPLE_PROFILES.filter((p) => {
      if (p.gender !== targetGender) return false;
      if (filters.keyword && !p.fullName.toLowerCase().includes(filters.keyword.toLowerCase())) return false;
      if (filters.matrimonyId && !(p.matrimonyId ?? '').toLowerCase().includes(filters.matrimonyId.toLowerCase())) return false;
      if (filters.ageMin && p.age < Number(filters.ageMin)) return false;
      if (filters.ageMax && p.age > Number(filters.ageMax)) return false;
      if (filters.heightMinCm && p.heightCm < Number(filters.heightMinCm)) return false;
      if (filters.heightMaxCm && p.heightCm > Number(filters.heightMaxCm)) return false;
      if (filters.nativeDistrict && p.nativeDistrict !== filters.nativeDistrict) return false;
      if (filters.rasi && p.rasi !== filters.rasi) return false;
      if (filters.nakshatra && p.nakshatra !== filters.nakshatra) return false;
      if (filters.verifiedOnly && !p.isVerified) return false;
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (filters.sortBy === 'AGE_ASC') return a.age - b.age;
      if (filters.sortBy === 'AGE_DESC') return b.age - a.age;
      return (b.compatibilityScore ?? 0) - (a.compatibilityScore ?? 0);
    });
  }, [isFirebaseConfigured, filters]);

  const displayedProfiles: DiscoveryCardProfile[] = isFirebaseConfigured ? liveItems : sampleResults;

  const activeChips = useMemo(() => {
    const chips: Array<{ key: keyof SearchFiltersState; label: string }> = [];
    if (filters.matrimonyId) chips.push({ key: 'matrimonyId', label: `ID: ${filters.matrimonyId}` });
    if (filters.keyword) chips.push({ key: 'keyword', label: `Keyword: ${filters.keyword}` });
    if (filters.nativeDistrict) chips.push({ key: 'nativeDistrict', label: `District: ${filters.nativeDistrict}` });
    if (filters.educationLevel) chips.push({ key: 'educationLevel', label: `Education: ${filters.educationLevel}` });
    if (filters.occupation) chips.push({ key: 'occupation', label: `Occupation: ${filters.occupation}` });
    if (filters.rasi) chips.push({ key: 'rasi', label: `Rasi: ${filters.rasi}` });
    if (filters.nakshatra) chips.push({ key: 'nakshatra', label: `Nakshatra: ${filters.nakshatra}` });
    if (filters.maritalStatus) chips.push({ key: 'maritalStatus', label: `Status: ${filters.maritalStatus}` });
    if (filters.familyType) chips.push({ key: 'familyType', label: `Family: ${filters.familyType}` });
    if (filters.verifiedOnly) chips.push({ key: 'verifiedOnly', label: 'Verified Only' });
    if (filters.withPhotosOnly) chips.push({ key: 'withPhotosOnly', label: 'With Photos' });
    return chips;
  }, [filters]);

  const clearChip = (key: keyof SearchFiltersState) => {
    setFilters((prev) => ({
      ...prev,
      [key]: typeof prev[key] === 'boolean' ? false : '',
    }));
  };

  const resetAllFilters = () => {
    setFilters({ ...initialFilters, nativeDistrict: '', ageMin: '18', ageMax: '45' });
  };

  const handleToggleShortlist = async (targetUid: string) => {
    if (!isFirebaseConfigured || !functions) {
      setSampleShortlist((prev) =>
        prev.includes(targetUid) ? prev.filter((id) => id !== targetUid) : [...prev, targetUid]
      );
      return;
    }

    const current = liveItems.find((p) => p.uid === targetUid);
    const nextAction = current?.shortlisted ? 'REMOVE' : 'ADD';
    try {
      const fn = httpsCallable(functions, 'toggleShortlist');
      await fn({ targetUid, action: nextAction });
      setLiveItems((prev) =>
        prev.map((p) => (p.uid === targetUid ? { ...p, shortlisted: nextAction === 'ADD' } : p))
      );
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    }
  };

  const handleSendContactRequest = async (targetUid: string) => {
    if (!isFirebaseConfigured || !functions) return;
    setErrorMsg(null);
    setRequestNotice(null);
    try {
      const fn = httpsCallable(functions, 'sendContactRequest');
      await fn({
        targetUid,
        message: 'Vanakkam! We would like to connect with your family regarding a marriage alliance.',
      });
      setRequestedUids((prev) => (prev.includes(targetUid) ? prev : [...prev, targetUid]));
      setRequestNotice('Contact request sent. Private details remain hidden until accepted.');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    }
  };

  const FilterPanelContent = (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <input
          placeholder="Matrimony ID (e.g. TM202600001)"
          value={filters.matrimonyId}
          onChange={(e) => setFilters((f) => ({ ...f, matrimonyId: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        />
        <input
          placeholder="Name / Keyword"
          value={filters.keyword}
          onChange={(e) => setFilters((f) => ({ ...f, keyword: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={18}
            max={75}
            placeholder="Min Age"
            value={filters.ageMin}
            onChange={(e) => setFilters((f) => ({ ...f, ageMin: e.target.value }))}
            className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
          />
          <input
            type="number"
            min={18}
            max={75}
            placeholder="Max Age"
            value={filters.ageMax}
            onChange={(e) => setFilters((f) => ({ ...f, ageMax: e.target.value }))}
            className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={130}
            max={220}
            placeholder="Min cm"
            value={filters.heightMinCm}
            onChange={(e) => setFilters((f) => ({ ...f, heightMinCm: e.target.value }))}
            className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
          />
          <input
            type="number"
            min={130}
            max={220}
            placeholder="Max cm"
            value={filters.heightMaxCm}
            onChange={(e) => setFilters((f) => ({ ...f, heightMaxCm: e.target.value }))}
            className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
          />
        </div>

        <select
          value={filters.maritalStatus}
          onChange={(e) => setFilters((f) => ({ ...f, maritalStatus: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        >
          <option value="">All Marital Statuses</option>
          {MARITAL_STATUSES.map((m) => (
            <option key={m.value} value={m.value}>{m.en}</option>
          ))}
        </select>

        <input
          placeholder="Community / Sub-community"
          value={filters.community}
          onChange={(e) => setFilters((f) => ({ ...f, community: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        />

        <input
          placeholder="Mother Tongue (e.g. Tamil)"
          value={filters.motherTongue}
          onChange={(e) => setFilters((f) => ({ ...f, motherTongue: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        />

        <select
          value={filters.nativeDistrict}
          onChange={(e) => setFilters((f) => ({ ...f, nativeDistrict: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        >
          <option value="">All Native Districts</option>
          {TAMIL_DISTRICTS.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>

        <select
          value={filters.educationLevel}
          onChange={(e) => setFilters((f) => ({ ...f, educationLevel: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        >
          <option value="">All Education Levels</option>
          {EDUCATION_LEVELS.map((ed) => (
            <option key={ed.value} value={ed.value}>{ed.en}</option>
          ))}
        </select>

        <input
          placeholder="Degree (e.g. B.E., MBBS)"
          value={filters.degree}
          onChange={(e) => setFilters((f) => ({ ...f, degree: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        />

        <select
          value={filters.employmentType}
          onChange={(e) => setFilters((f) => ({ ...f, employmentType: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        >
          <option value="">All Employment Types</option>
          <option value="PRIVATE">Private Sector</option>
          <option value="GOVERNMENT">Government</option>
          <option value="BUSINESS">Business</option>
          <option value="SELF_EMPLOYED">Self Employed</option>
        </select>

        <input
          placeholder="Occupation"
          value={filters.occupation}
          onChange={(e) => setFilters((f) => ({ ...f, occupation: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        />

        <input
          placeholder="Work Location"
          value={filters.workLocation}
          onChange={(e) => setFilters((f) => ({ ...f, workLocation: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        />

        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min LPA"
            value={filters.salaryMinLpa}
            onChange={(e) => setFilters((f) => ({ ...f, salaryMinLpa: e.target.value }))}
            className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
          />
          <input
            type="number"
            min={0}
            placeholder="Max LPA"
            value={filters.salaryMaxLpa}
            onChange={(e) => setFilters((f) => ({ ...f, salaryMaxLpa: e.target.value }))}
            className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
          />
        </div>

        <select
          value={filters.familyType}
          onChange={(e) => setFilters((f) => ({ ...f, familyType: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        >
          <option value="">All Family Types</option>
          <option value="NUCLEAR">Nuclear</option>
          <option value="JOINT">Joint</option>
        </select>

        <select
          value={filters.familyValues}
          onChange={(e) => setFilters((f) => ({ ...f, familyValues: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        >
          <option value="">All Family Values</option>
          <option value="TRADITIONAL">Traditional</option>
          <option value="MODERATE">Moderate</option>
          <option value="LIBERAL">Liberal</option>
        </select>

        <select
          value={filters.rasi}
          onChange={(e) => setFilters((f) => ({ ...f, rasi: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        >
          <option value="">All Rasis</option>
          {TAMIL_RASIS.map((r) => (
            <option key={r.value} value={r.value}>{r.en}</option>
          ))}
        </select>

        <select
          value={filters.nakshatra}
          onChange={(e) => setFilters((f) => ({ ...f, nakshatra: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        >
          <option value="">All Nakshatras</option>
          {TAMIL_NAKSHATRAS.map((n) => (
            <option key={n.value} value={n.value}>{n.en}</option>
          ))}
        </select>

        <select
          value={filters.doshamPreference}
          onChange={(e) => setFilters((f) => ({ ...f, doshamPreference: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        >
          <option value="">Any Dosham Preference</option>
          <option value="NO_DOSHAM">No Dosham</option>
          <option value="CHEVVAI">Chevvai Dosham</option>
          <option value="RAHU_KETU">Rahu-Ketu Dosham</option>
          <option value="ANY">Any</option>
        </select>

        <select
          value={filters.recentlyJoinedDays}
          onChange={(e) => setFilters((f) => ({ ...f, recentlyJoinedDays: e.target.value }))}
          className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2"
        >
          <option value="">Joined Anytime</option>
          <option value="7">Joined Last 7 Days</option>
          <option value="30">Joined Last 30 Days</option>
          <option value="90">Joined Last 90 Days</option>
        </select>
      </div>

      <div className="flex flex-wrap gap-4 pt-1">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.verifiedOnly}
            onChange={(e) => setFilters((f) => ({ ...f, verifiedOnly: e.target.checked }))}
            className="accent-maroon-700"
          />
          <span>Verified Profiles Only</span>
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.withPhotosOnly}
            onChange={(e) => setFilters((f) => ({ ...f, withPhotosOnly: e.target.checked }))}
            className="accent-maroon-700"
          />
          <span>Profiles With Photos</span>
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.hasHoroscopeDoc}
            onChange={(e) => setFilters((f) => ({ ...f, hasHoroscopeDoc: e.target.checked }))}
            className="accent-maroon-700"
          />
          <span>Horoscope Attached</span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-stone-200 dark:border-stone-800">
        <Button variant="ghost" size="sm" onClick={resetAllFilters} leftIcon={<RotateCcw className="h-3.5 w-3.5" />}>
          {t.common.reset}
        </Button>
        <Button
          size="sm"
          onClick={() => {
            setDrawerOpen(false);
            void runLiveSearch(false);
          }}
          leftIcon={<Search className="h-3.5 w-3.5" />}
        >
          {t.search.applyFilters}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          {!isFirebaseConfigured && <Badge variant="gold">{t.common.sampleBadge}</Badge>}
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-maroon-700 dark:text-gold-300">
            {t.search.title}
          </h1>
          <p className="text-xs text-charcoal-muted dark:text-stone-400">{t.search.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Bride / Groom Toggle */}
          <div className="inline-flex rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-1">
            <button
              type="button"
              onClick={() => setFilters((f) => ({ ...f, lookingFor: 'BRIDE' }))}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filters.lookingFor === 'BRIDE'
                  ? 'bg-maroon-700 text-white'
                  : 'text-charcoal-muted dark:text-stone-300'
              }`}
            >
              {t.home.bride}
            </button>
            <button
              type="button"
              onClick={() => setFilters((f) => ({ ...f, lookingFor: 'GROOM' }))}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filters.lookingFor === 'GROOM'
                  ? 'bg-maroon-700 text-white'
                  : 'text-charcoal-muted dark:text-stone-300'
              }`}
            >
              {t.home.groom}
            </button>
          </div>

          <select
            aria-label="Sort results"
            value={filters.sortBy}
            onChange={(e) =>
              setFilters((f) => ({
                ...f,
                sortBy: e.target.value as SearchFiltersState['sortBy'],
              }))
            }
            className="rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-xs"
          >
            <option value="RECENTLY_JOINED">{t.search.sortRecentlyJoined}</option>
            <option value="RECENTLY_UPDATED">{t.search.sortRecentlyUpdated}</option>
            <option value="AGE_ASC">{t.search.sortAgeAsc}</option>
            <option value="AGE_DESC">{t.search.sortAgeDesc}</option>
          </select>

          <Button
            variant="outline"
            size="sm"
            className="lg:hidden"
            onClick={() => setDrawerOpen(true)}
            leftIcon={<SlidersHorizontal className="h-4 w-4" />}
          >
            {t.search.openFilters}
          </Button>
        </div>
      </div>

      {/* Desktop Filter Panel */}
      <Card className="hidden lg:block p-5 space-y-3">
        <div className="flex items-center gap-2 font-semibold text-sm text-maroon-700 dark:text-gold-300">
          <Filter className="h-4 w-4" />
          {t.search.filtersTitle}
        </div>
        {FilterPanelContent}
      </Card>

      {/* Mobile Filter Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end bg-black/50">
          <div className="w-full max-w-md bg-warm-white dark:bg-stone-950 h-full overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-3">
              <span className="font-serif font-bold text-maroon-700 dark:text-gold-300">
                {t.search.filtersTitle}
              </span>
              <button type="button" onClick={() => setDrawerOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            {FilterPanelContent}
          </div>
        </div>
      )}

      {/* Active Filter Chips & Result Count */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-charcoal dark:text-stone-200">
            {t.search.resultsCount.replace('{count}', String(displayedProfiles.length))}
          </span>
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => clearChip(chip.key)}
              className="inline-flex items-center gap-1 rounded-full bg-maroon-50 dark:bg-maroon-900/40 border border-maroon-200 dark:border-maroon-800 px-2.5 py-1 text-maroon-700 dark:text-gold-300"
            >
              {chip.label}
              <X className="h-3 w-3" />
            </button>
          ))}
        </div>
      </div>

      {requestNotice && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
          {requestNotice}
        </div>
      )}

      {errorMsg && (
        <div className="space-y-2">
          <ErrorState message={errorMsg} />
          <Button size="sm" variant="outline" onClick={() => void runLiveSearch(false)}>
            {t.search.retry}
          </Button>
        </div>
      )}

      {/* Loading Skeletons */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="h-80 animate-pulse p-5 space-y-4">
              <div className="h-28 rounded-xl bg-stone-200 dark:bg-stone-800" />
              <div className="h-4 w-2/3 rounded bg-stone-200 dark:bg-stone-800" />
              <div className="h-4 w-1/2 rounded bg-stone-200 dark:bg-stone-800" />
            </Card>
          ))}
        </div>
      ) : displayedProfiles.length === 0 ? (
        <EmptyState
          title={t.common.noResults}
          description="Try broadening age, district, career, or horoscope filters."
          action={
            <Button variant="outline" onClick={resetAllFilters}>
              {t.common.reset}
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedProfiles.map((profile) => (
              <ProfileCard
                key={profile.uid}
                profile={profile}
                shortlisted={
                  isFirebaseConfigured
                    ? ('shortlisted' in profile ? Boolean(profile.shortlisted) : false)
                    : sampleShortlist.includes(profile.uid)
                }
                contactRequested={requestedUids.includes(profile.uid)}
                onToggleShortlist={(uid) => void handleToggleShortlist(uid)}
                onSendContactRequest={
                  isFirebaseConfigured ? (uid) => void handleSendContactRequest(uid) : undefined
                }
                onViewProfile={(p) => navigate(`/member/profile/${p.uid}`)}
              />
            ))}
          </div>

          {isFirebaseConfigured && hasMore && nextCursor && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                loading={loadingMore}
                onClick={() => void runLiveSearch(true, nextCursor)}
              >
                {t.search.loadMore}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
