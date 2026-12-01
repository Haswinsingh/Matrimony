import { Heart, Lock, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { GlassCard, GlassPanel } from '../../components/ui/Glass';
import { SectionHeading } from '../../components/ui/SectionHeading';

export function AboutPage() {
  const { t } = useTranslation();

  const values = [
    { icon: Heart, title: t('about.value1Title'), desc: t('about.value1Desc') },
    { icon: Lock, title: t('about.value2Title'), desc: t('about.value2Desc') },
    { icon: Sparkles, title: t('about.value3Title'), desc: t('about.value3Desc') },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <SectionHeading title={t('about.title')} subtitle={t('about.subtitle')} />

      <GlassPanel className="p-8 sm:p-10 space-y-4">
        <h3 className="text-2xl font-serif font-bold text-[#8B2452]">{t('about.missionTitle')}</h3>
        <p className="text-base text-[#25212A]/85 leading-relaxed">{t('about.missionBody')}</p>
      </GlassPanel>

      <div className="space-y-8">
        <h3 className="text-2xl sm:text-3xl font-serif font-bold text-[#8B2452] text-center">
          {t('about.valuesTitle')}
        </h3>
        <div className="grid md:grid-cols-3 gap-6">
          {values.map((val) => {
            const Icon = val.icon;
            return (
              <GlassCard key={val.title} hover className="p-6 space-y-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#8B2452]/10 border border-[#8B2452]/15 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-[#8B2452]" />
                </div>
                <h4 className="font-serif text-lg font-bold text-[#25212A]">{val.title}</h4>
                <p className="text-sm text-[#77717D] leading-relaxed">{val.desc}</p>
              </GlassCard>
            );
          })}
        </div>
      </div>

      <div className="text-center">
        <Link to="/register">
          <Button variant="primary" size="lg">
            {t('common.getStarted')}
          </Button>
        </Link>
      </div>
    </div>
  );
}
