import { Search, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from './Button';
import { Select } from './Select';

export function SearchBar() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [gender, setGender] = useState<'FEMALE' | 'MALE'>('FEMALE');
  const [ageFrom, setAgeFrom] = useState('22');
  const [ageTo, setAgeTo] = useState('32');
  const [location, setLocation] = useState('ALL');
  const [community, setCommunity] = useState('ALL');
  const [promptVisible, setPromptVisible] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isAuthenticated) {
      const params = new URLSearchParams({
        gender,
        ageMin: ageFrom,
        ageMax: ageTo,
      });
      if (location !== 'ALL') params.set('city', location);
      if (community !== 'ALL') params.set('religion', community);
      navigate(`/dashboard/search?${params.toString()}`);
      return;
    }
    setPromptVisible(true);
  };

  return (
    <div className="glass-panel rounded-[28px] p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#8B2452] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#D9A441]" />
            <span>{t('search.title')}</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#77717D] mt-0.5">{t('search.subtitle')}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3.5 items-end">
        <Select
          label={t('search.lookingFor')}
          value={gender}
          onChange={(e) => setGender(e.target.value as 'FEMALE' | 'MALE')}
          options={[
            { value: 'FEMALE', label: t('search.bride') },
            { value: 'MALE', label: t('search.groom') },
          ]}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <Select
            label={t('search.ageFrom')}
            value={ageFrom}
            onChange={(e) => setAgeFrom(e.target.value)}
            options={Array.from({ length: 23 }, (_, i) => {
              const v = String(18 + i);
              return { value: v, label: v };
            })}
          />
          <Select
            label={t('search.ageTo')}
            value={ageTo}
            onChange={(e) => setAgeTo(e.target.value)}
            options={Array.from({ length: 30 }, (_, i) => {
              const v = String(21 + i);
              return { value: v, label: v };
            })}
          />
        </div>

        <Select
          label={t('search.location')}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          options={[
            { value: 'ALL', label: t('search.allLocations') },
            { value: 'CHENNAI', label: t('search.chennai') },
            { value: 'COIMBATORE', label: t('search.coimbatore') },
            { value: 'MADURAI', label: t('search.madurai') },
            { value: 'TRICHY', label: t('search.trichy') },
            { value: 'BENGALURU', label: t('search.bengaluru') },
            { value: 'OVERSEAS', label: t('search.overseas') },
          ]}
        />

        <Select
          label={t('search.community')}
          value={community}
          onChange={(e) => setCommunity(e.target.value)}
          options={[
            { value: 'ALL', label: t('search.allCommunities') },
            { value: 'TAMIL_HINDU', label: 'Tamil Hindu' },
            { value: 'TAMIL_CHRISTIAN', label: 'Tamil Christian' },
            { value: 'TAMIL_MUSLIM', label: 'Tamil Muslim' },
          ]}
        />

        <Button type="submit" variant="primary" size="md" className="w-full h-[42px]">
          <Search className="w-4 h-4" />
          <span>{t('search.searchButton')}</span>
        </Button>
      </form>

      {promptVisible && !isAuthenticated && (
        <div className="mt-4 p-4 rounded-2xl glass-subtle border-[#D9A441]/35 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#25212A]">{t('search.searchPrompt')}</p>
          <Button variant="secondary" size="sm" onClick={() => navigate('/register')}>
            {t('common.getStarted')}
          </Button>
        </div>
      )}
    </div>
  );
}
