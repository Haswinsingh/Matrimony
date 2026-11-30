import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { t, i18n } = useTranslation();

  const toggleLanguage = () => {
    void i18n.changeLanguage(i18n.language === 'en' ? 'ta' : 'en');
  };

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      aria-label="Switch language"
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-medium text-white transition-colors cursor-pointer ${className}`}
    >
      <Globe className="w-4 h-4 text-[#D4AF37]" />
      <span>{t('language')}</span>
    </button>
  );
}
