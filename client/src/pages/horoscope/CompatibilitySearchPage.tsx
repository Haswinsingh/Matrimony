import { Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export function CompatibilitySearchPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [targetId, setTargetId] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = targetId.trim();
    if (!cleaned) return;
    navigate(`/dashboard/compatibility/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="max-w-xl bg-white rounded-2xl border border-[#D4AF37]/30 p-6 sm:p-8 shadow-sm space-y-5">
      <div>
        <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
          {t('horoscope.compatibilityTitle')}
        </h1>
        <p className="text-sm text-[#221F1F]/70 mt-1">
          {t('horoscope.compatibilitySubtitle')}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label={t('horoscope.targetMatrimonyId')}
          placeholder="TM202600001"
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
        />
        <Button type="submit" size="lg">
          <Sparkles className="w-4 h-4" />
          <span>{t('horoscope.runPorutham')}</span>
        </Button>
      </form>
    </div>
  );
}
