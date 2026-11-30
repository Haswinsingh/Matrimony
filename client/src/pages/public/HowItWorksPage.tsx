import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { SectionHeading } from '../../components/ui/SectionHeading';

export function HowItWorksPage() {
  const { t } = useTranslation();

  const steps = [
    { num: '01', title: t('home.step1Title'), desc: t('home.step1Desc') },
    { num: '02', title: t('home.step2Title'), desc: t('home.step2Desc') },
    { num: '03', title: t('home.step3Title'), desc: t('home.step3Desc') },
    { num: '04', title: t('home.step4Title'), desc: t('home.step4Desc') },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <SectionHeading title={t('home.howTitle')} subtitle={t('home.howSubtitle')} />

      <div className="grid sm:grid-cols-2 gap-6">
        {steps.map((step) => (
          <div
            key={step.num}
            className="bg-white rounded-2xl border border-[#D4AF37]/30 p-7 shadow-sm space-y-3"
          >
            <span className="font-serif text-3xl font-bold text-[#D4AF37]">{step.num}</span>
            <h3 className="text-xl font-serif font-bold text-[#6B1D2F]">{step.title}</h3>
            <p className="text-sm text-[#221F1F]/75 leading-relaxed">{step.desc}</p>
          </div>
        ))}
      </div>

      <div className="text-center flex flex-wrap justify-center gap-3">
        <Link to="/register">
          <Button variant="primary" size="lg">
            {t('common.getStarted')}
          </Button>
        </Link>
        <Link to="/plans">
          <Button variant="outline" size="lg">
            {t('common.viewPlans')}
          </Button>
        </Link>
      </div>
    </div>
  );
}
