import { Heart, Lock, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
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

      <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-8 shadow-sm space-y-4">
        <h3 className="text-xl font-serif font-bold text-[#6B1D2F]">{t('about.missionTitle')}</h3>
        <p className="text-base text-[#221F1F]/80 leading-relaxed">{t('about.missionBody')}</p>
      </div>

      <div className="space-y-8">
        <h3 className="text-2xl font-serif font-bold text-[#6B1D2F] text-center">
          {t('about.valuesTitle')}
        </h3>
        <div className="grid md:grid-cols-3 gap-6">
          {values.map((val) => {
            const Icon = val.icon;
            return (
              <div
                key={val.title}
                className="bg-white rounded-2xl border border-[#D4AF37]/30 p-6 space-y-3 shadow-sm"
              >
                <div className="w-10 h-10 rounded-xl bg-[#6B1D2F]/10 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-[#6B1D2F]" />
                </div>
                <h4 className="font-serif font-bold text-[#221F1F]">{val.title}</h4>
                <p className="text-sm text-[#221F1F]/75 leading-relaxed">{val.desc}</p>
              </div>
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
