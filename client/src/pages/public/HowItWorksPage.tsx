import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { GlassCard } from '../../components/ui/Glass';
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
          <GlassCard key={step.num} hover className="p-7 sm:p-8 space-y-3.5">
            <span className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-gradient-to-br from-[#8B2452] to-[#C46A8B] font-serif text-xl font-bold text-[#F4D078]">
              {step.num}
            </span>
            <h3 className="text-xl font-serif font-bold text-[#8B2452]">{step.title}</h3>
            <p className="text-sm text-[#77717D] leading-relaxed">{step.desc}</p>
          </GlassCard>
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
