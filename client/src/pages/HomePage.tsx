import { motion } from 'framer-motion';
import {
  CheckCircle2,
  HeartHandshake,
  Lock,
  Quote,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { GlassAccordion, GlassCard } from '../components/ui/Glass';
import { ProfileCard, type ProfileCardData } from '../components/ui/ProfileCard';
import { SearchBar } from '../components/ui/SearchBar';
import { SectionHeading } from '../components/ui/SectionHeading';

const ILLUSTRATIVE_RECENT_PROFILES: ProfileCardData[] = [
  {
    id: 'preview-1',
    matrimonyId: 'TM2026-PREVIEW-01',
    age: 26,
    heightLabel: '5\'4"',
    education: 'B.E. Computer Science',
    occupation: 'Software Engineer',
    location: 'Chennai, Tamil Nadu',
    community: 'Tamil Hindu',
    isVerified: true,
    isIllustrative: true,
  },
  {
    id: 'preview-2',
    matrimonyId: 'TM2026-PREVIEW-02',
    age: 29,
    heightLabel: '5\'10"',
    education: 'MBA Finance',
    occupation: 'Financial Analyst',
    location: 'Coimbatore, Tamil Nadu',
    community: 'Tamil Hindu',
    isVerified: true,
    isIllustrative: true,
  },
  {
    id: 'preview-3',
    matrimonyId: 'TM2026-PREVIEW-03',
    age: 25,
    heightLabel: '5\'3"',
    education: 'M.Sc. Biotechnology',
    occupation: 'Research Associate',
    location: 'Madurai, Tamil Nadu',
    community: 'Tamil Christian',
    isVerified: true,
    isIllustrative: true,
  },
];

const ILLUSTRATIVE_FEATURED_PROFILES: ProfileCardData[] = [
  {
    id: 'featured-1',
    matrimonyId: 'TM2026-PREVIEW-04',
    age: 30,
    heightLabel: '5\'11"',
    education: 'M.S. Data Science',
    occupation: 'Lead Engineer',
    location: 'Bengaluru, Karnataka',
    community: 'Tamil Hindu',
    isVerified: true,
    isIllustrative: true,
  },
  {
    id: 'featured-2',
    matrimonyId: 'TM2026-PREVIEW-05',
    age: 27,
    heightLabel: '5\'5"',
    education: 'MBBS',
    occupation: 'Resident Physician',
    location: 'Tiruchirappalli, Tamil Nadu',
    community: 'Tamil Muslim',
    isVerified: true,
    isIllustrative: true,
  },
  {
    id: 'featured-3',
    matrimonyId: 'TM2026-PREVIEW-06',
    age: 28,
    heightLabel: '5\'9"',
    education: 'B.Tech + MBA',
    occupation: 'Product Manager',
    location: 'Singapore',
    community: 'Tamil Hindu',
    isVerified: true,
    isIllustrative: true,
  },
];

export function HomePage() {
  const { t } = useTranslation();

  const steps = [
    { num: '01', title: t('home.step1Title'), desc: t('home.step1Desc') },
    { num: '02', title: t('home.step2Title'), desc: t('home.step2Desc') },
    { num: '03', title: t('home.step3Title'), desc: t('home.step3Desc') },
    { num: '04', title: t('home.step4Title'), desc: t('home.step4Desc') },
  ];

  const reasons = [
    { icon: Lock, title: t('home.why1Title'), desc: t('home.why1Desc') },
    { icon: Sparkles, title: t('home.why2Title'), desc: t('home.why2Desc') },
    { icon: ShieldCheck, title: t('home.why3Title'), desc: t('home.why3Desc') },
    { icon: Smartphone, title: t('home.why4Title'), desc: t('home.why4Desc') },
  ];

  const faqs = [
    { q: t('faq.q1'), a: t('faq.a1') },
    { q: t('faq.q2'), a: t('faq.a2') },
    { q: t('faq.q3'), a: t('faq.a3') },
    { q: t('faq.q4'), a: t('faq.a4') },
  ];

  return (
    <div className="space-y-20 pb-8 pt-4">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative glass-brand rounded-[32px] text-white overflow-hidden px-6 sm:px-12 py-14 sm:py-24">
          <div
            aria-hidden="true"
            className="absolute -top-24 -right-16 w-80 h-80 rounded-full bg-[#D9A441]/25 blur-3xl pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-24 left-1/3 w-80 h-80 rounded-full bg-[#C46A8B]/30 blur-3xl pointer-events-none"
          />

          <div className="grid lg:grid-cols-12 gap-10 items-center relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-8 space-y-6"
            >
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/12 backdrop-blur-md border border-white/25 text-xs font-semibold text-[#F4D078]">
                <ShieldCheck className="w-4 h-4" />
                {t('hero.badge')}
              </span>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-serif font-bold leading-[1.1] tracking-tight">
                {t('hero.title')}
              </h1>

              <p className="text-base sm:text-lg text-white/85 leading-relaxed max-w-2xl">
                {t('hero.subtitle')}
              </p>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link to="/register">
                  <Button variant="secondary" size="lg">
                    {t('hero.ctaPrimary')}
                  </Button>
                </Link>
                <Link to="/how-it-works">
                  <Button
                    variant="outline"
                    size="lg"
                    className="!bg-white/10 !border-white/35 !text-white hover:!bg-white/20"
                  >
                    {t('hero.ctaSecondary')}
                  </Button>
                </Link>
              </div>
            </motion.div>

            {/* Glass Trust Highlights */}
            <div className="lg:col-span-4 space-y-3">
              {[t('hero.trust1'), t('hero.trust2'), t('hero.trust3')].map((trustItem) => (
                <div
                  key={trustItem}
                  className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center gap-3 text-sm font-medium text-white/95"
                >
                  <span className="w-8 h-8 rounded-xl bg-[#D9A441]/25 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4 text-[#F4D078]" />
                  </span>
                  <span>{trustItem}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Search Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-14 relative z-20">
        <SearchBar />
      </section>

      {/* Recently Joined Profiles */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <SectionHeading
          title={t('home.recentTitle')}
          subtitle={t('home.recentSubtitle')}
        />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {ILLUSTRATIVE_RECENT_PROFILES.map((profile) => (
            <ProfileCard key={profile.id} profile={profile} />
          ))}
        </div>
        <p className="text-center text-xs text-[#77717D]">{t('common.privacyNote')}</p>
      </section>

      {/* Featured Profiles */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <SectionHeading
          title={t('home.featuredTitle')}
          subtitle={t('home.featuredSubtitle')}
        />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {ILLUSTRATIVE_FEATURED_PROFILES.map((profile) => (
            <ProfileCard key={profile.id} profile={profile} />
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="glass-panel rounded-[30px] p-6 sm:p-12 space-y-10">
          <SectionHeading title={t('home.howTitle')} subtitle={t('home.howSubtitle')} />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {steps.map((step) => (
              <div
                key={step.num}
                className="p-6 rounded-2xl glass-subtle glass-card-hover space-y-3"
              >
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-[#8B2452] to-[#C46A8B] font-serif text-lg font-bold text-[#F4D078]">
                  {step.num}
                </span>
                <h3 className="text-lg font-serif font-bold text-[#8B2452]">
                  {step.title}
                </h3>
                <p className="text-sm text-[#77717D] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Our Platform */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <SectionHeading title={t('home.whyTitle')} subtitle={t('home.whySubtitle')} />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {reasons.map((item) => {
            const Icon = item.icon;
            return (
              <GlassCard key={item.title} hover className="p-6 space-y-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#8B2452]/10 border border-[#8B2452]/15 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-[#8B2452]" />
                </div>
                <h3 className="text-base font-serif font-bold text-[#25212A]">
                  {item.title}
                </h3>
                <p className="text-sm text-[#77717D] leading-relaxed">{item.desc}</p>
              </GlassCard>
            );
          })}
        </div>
      </section>

      {/* Membership Benefits */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="glass-brand rounded-[30px] p-8 sm:p-12 text-white flex flex-col lg:flex-row items-center justify-between gap-8 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute -right-12 -bottom-12 w-64 h-64 rounded-full bg-[#D9A441]/20 blur-3xl pointer-events-none"
          />
          <div className="space-y-3 max-w-xl relative z-10">
            <h2 className="text-2xl sm:text-3xl font-serif font-bold">
              {t('home.benefitsTitle')}
            </h2>
            <p className="text-sm sm:text-base text-white/85">{t('home.benefitsSubtitle')}</p>
          </div>
          <div className="flex flex-wrap gap-3 relative z-10">
            <Link to="/plans">
              <Button variant="secondary" size="lg">
                {t('common.viewPlans')}
              </Button>
            </Link>
            <Link to="/register">
              <Button
                variant="outline"
                size="lg"
                className="!bg-white/10 !border-white/40 !text-white hover:!bg-white/20"
              >
                {t('common.getStarted')}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Success Stories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <SectionHeading
          title={t('home.storiesTitle')}
          subtitle={t('home.storiesSubtitle')}
        />
        <div className="grid md:grid-cols-2 gap-6">
          {[
            {
              couple: t('home.story1Couple'),
              location: t('home.story1Location'),
              quote: t('home.story1Quote'),
            },
            {
              couple: t('home.story2Couple'),
              location: t('home.story2Location'),
              quote: t('home.story2Quote'),
            },
          ].map((story) => (
            <GlassCard key={story.couple} hover className="p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#8B2452]/10 flex items-center justify-center">
                  <HeartHandshake className="w-5 h-5 text-[#8B2452]" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#8B2452]">{story.couple}</h3>
                  <p className="text-xs text-[#77717D]">{story.location}</p>
                </div>
              </div>
              <p className="text-sm text-[#25212A]/80 italic leading-relaxed">
                “{story.quote}”
              </p>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <SectionHeading
          title={t('home.testimonialsTitle')}
          subtitle={t('home.testimonialsSubtitle')}
        />
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { quote: t('home.testimonial1'), author: t('home.testimonial1Author') },
            { quote: t('home.testimonial2'), author: t('home.testimonial2Author') },
            { quote: t('home.testimonial3'), author: t('home.testimonial3Author') },
          ].map((item) => (
            <GlassCard key={item.author} hover className="p-6 space-y-4">
              <Quote className="w-6 h-6 text-[#D9A441]" />
              <p className="text-sm text-[#25212A]/80 leading-relaxed">{item.quote}</p>
              <p className="text-xs font-semibold text-[#8B2452]">{item.author}</p>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <SectionHeading title={t('home.faqTitle')} subtitle={t('home.faqSubtitle')} />
        <GlassAccordion items={faqs} />
      </section>
    </div>
  );
}
