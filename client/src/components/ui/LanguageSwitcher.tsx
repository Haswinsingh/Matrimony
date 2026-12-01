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
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/55 hover:bg-white/85 backdrop-blur-md border border-white/75 text-xs sm:text-sm font-semibold text-[#25212A] shadow-xs transition-all cursor-pointer ${className}`}
    >
      <Globe className="w-4 h-4 text-[#8B2452]" />
      <span>{t('language')}</span>
    </button>
  );
}
