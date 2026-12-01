import { useTranslation } from 'react-i18next';
import { GlassPanel } from '../../components/ui/Glass';
import { SectionHeading } from '../../components/ui/SectionHeading';

export function PrivacyPolicyPage() {
  const { t } = useTranslation();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <SectionHeading title={t('legal.privacyTitle')} subtitle={t('legal.privacyUpdated')} />
      <GlassPanel className="p-7 sm:p-10 space-y-4 text-sm sm:text-base text-[#25212A]/85 leading-relaxed">
        <p>{t('legal.privacyP1')}</p>
        <p>{t('legal.privacyP2')}</p>
        <p>{t('legal.privacyP3')}</p>
      </GlassPanel>
    </div>
  );
}
