import { motion } from 'framer-motion';
import {
  CheckCircle2,
  ChevronDown,
  HeartHandshake,
  Lock,
  Quote,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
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
  const [openFaq, setOpenFaq] = useState<number | null>(0);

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
    <div className="space-y-20 pb-8">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-[#6B1D2F] via-[#591626] to-[#3B0C17] text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="max-w-3xl space-y-6"
          >
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-[#D4AF37]/40 text-xs font-semibold text-[#D4AF37]">
              <ShieldCheck className="w-4 h-4" />
              {t('hero.badge')}
            </span>

            <h1 className="text-3xl sm:text-5xl font-serif font-bold leading-tight">
              {t('hero.title')}
            </h1>

            <p className="text-base sm:text-lg text-white/85 leading-relaxed">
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
                  className="border-white/40 text-white hover:bg-white/10"
                >
                  {t('hero.ctaSecondary')}
                </Button>
              </Link>
            </div>

            <div className="pt-4 flex flex-wrap gap-6 text-xs sm:text-sm text-white/80">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
                {t('hero.trust1')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
                {t('hero.trust2')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
                {t('hero.trust3')}
              </span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Search Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-24 relative z-10">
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
        <p className="text-center text-xs text-[#221F1F]/60">{t('common.privacyNote')}</p>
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
      <section className="bg-white border-y border-[#D4AF37]/25 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <SectionHeading title={t('home.howTitle')} subtitle={t('home.howSubtitle')} />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((step) => (
              <div
                key={step.num}
                className="p-6 rounded-2xl bg-[#FAF6F0] border border-[#D4AF37]/30 space-y-3"
              >
                <span className="inline-block font-serif text-2xl font-bold text-[#D4AF37]">
                  {step.num}
                </span>
                <h3 className="text-lg font-serif font-semibold text-[#6B1D2F]">
                  {step.title}
                </h3>
                <p className="text-sm text-[#221F1F]/75 leading-relaxed">{step.desc}</p>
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
              <div
                key={item.title}
                className="p-6 rounded-2xl bg-white border border-[#D4AF37]/30 shadow-sm space-y-3"
              >
                <div className="w-11 h-11 rounded-xl bg-[#6B1D2F]/10 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-[#6B1D2F]" />
                </div>
                <h3 className="text-base font-serif font-semibold text-[#221F1F]">
                  {item.title}
                </h3>
                <p className="text-sm text-[#221F1F]/70 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Membership Benefits */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-[#6B1D2F] to-[#4E1220] rounded-3xl p-8 sm:p-12 text-white flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="space-y-3 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-serif font-bold">
              {t('home.benefitsTitle')}
            </h2>
            <p className="text-sm sm:text-base text-white/85">{t('home.benefitsSubtitle')}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/plans">
              <Button variant="secondary" size="lg">
                {t('common.viewPlans')}
              </Button>
            </Link>
            <Link to="/register">
              <Button
                variant="outline"
                size="lg"
                className="border-white/40 text-white hover:bg-white/10"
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
            <div
              key={story.couple}
              className="bg-white rounded-2xl border border-[#D4AF37]/30 p-6 sm:p-8 space-y-4 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#6B1D2F]/10 flex items-center justify-center">
                  <HeartHandshake className="w-5 h-5 text-[#6B1D2F]" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-[#6B1D2F]">{story.couple}</h3>
                  <p className="text-xs text-[#221F1F]/65">{story.location}</p>
                </div>
              </div>
              <p className="text-sm text-[#221F1F]/80 italic leading-relaxed">
                “{story.quote}”
              </p>
            </div>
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
            <div
              key={item.author}
              className="bg-white rounded-2xl border border-[#D4AF37]/30 p-6 space-y-4 shadow-sm"
            >
              <Quote className="w-6 h-6 text-[#D4AF37]" />
              <p className="text-sm text-[#221F1F]/80 leading-relaxed">{item.quote}</p>
              <p className="text-xs font-semibold text-[#6B1D2F]">{item.author}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <SectionHeading title={t('home.faqTitle')} subtitle={t('home.faqSubtitle')} />
        <div className="space-y-3">
          {faqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="bg-white rounded-xl border border-[#D4AF37]/30 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-5 py-4 flex items-center justify-between text-left font-medium text-sm sm:text-base text-[#221F1F] cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#6B1D2F] transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-[#221F1F]/75 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
