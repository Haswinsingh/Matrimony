import { useTranslation } from 'react-i18next';
import { SectionHeading } from '../../components/ui/SectionHeading';

export function TermsPage() {
  const { t } = useTranslation();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <SectionHeading title={t('legal.termsTitle')} subtitle={t('legal.termsUpdated')} />
      <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-7 sm:p-9 space-y-4 text-sm sm:text-base text-[#221F1F]/80 leading-relaxed shadow-sm">
        <p>{t('legal.termsP1')}</p>
        <p>{t('legal.termsP2')}</p>
        <p>{t('legal.termsP3')}</p>
      </div>
    </div>
  );
}
