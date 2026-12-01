import { useTranslation } from 'react-i18next';
import { GlassAccordion } from '../../components/ui/Glass';
import { SectionHeading } from '../../components/ui/SectionHeading';

export function FaqPage() {
  const { t } = useTranslation();

  const faqs = [
    { q: t('faq.q1'), a: t('faq.a1') },
    { q: t('faq.q2'), a: t('faq.a2') },
    { q: t('faq.q3'), a: t('faq.a3') },
    { q: t('faq.q4'), a: t('faq.a4') },
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <SectionHeading title={t('home.faqTitle')} subtitle={t('home.faqSubtitle')} />
      <GlassAccordion items={faqs} />
    </div>
  );
}
