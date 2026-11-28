import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Compass,
  HeartHandshake,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useI18n } from '@/i18n/I18nContext';
import { SAMPLE_PROFILES, SAMPLE_TESTIMONIALS } from '@/data/sampleData';
import { TAMIL_DISTRICTS } from '@/lib/constants';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ProfileCard } from '@/components/ui/ProfileCard';
import { SampleDataBanner } from '@/components/ui/StateBlocks';

export const HomePage: React.FC = () => {
  const { lang, t } = useI18n();
  const navigate = useNavigate();

  const [lookingFor, setLookingFor] = useState<'BRIDE' | 'GROOM'>('BRIDE');
  const [minAge, setMinAge] = useState('22');
  const [maxAge, setMaxAge] = useState('32');
  const [district, setDistrict] = useState('');

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const target = lookingFor === 'BRIDE' ? '/member/brides' : '/member/grooms';
    const params = new URLSearchParams({
      minAge,
      maxAge,
      ...(district ? { district } : {}),
    });
    navigate(`${target}?${params.toString()}`);
  };

  return (
    <div className="space-y-20 pb-8">
      {/* Hero Section */}
      <section className="relative overflow-hidden maroon-gradient text-white">
        <div className="absolute inset-0 kolam-pattern opacity-35" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <Badge variant="gold" className="bg-gold-400/20 text-gold-200 border-gold-400/40">
                <Sparkles className="h-3.5 w-3.5" />
                {t.home.heroBadge}
              </Badge>

              <h1 className="font-serif text-3xl sm:text-5xl font-bold leading-tight text-warm-white">
                {t.home.heroTitle}
              </h1>

              <p className="text-base sm:text-lg text-stone-200/90 max-w-2xl leading-relaxed">
                {t.home.heroSubtitle}
              </p>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link to="/register">
                  <Button variant="secondary" size="lg">
                    {t.home.ctaRegister}
                    <ArrowRight className="h-4 w-4 ml-1 inline" />
                  </Button>
                </Link>
                <Link to="/member/brides">
                  <Button
                    variant="outline"
                    size="lg"
                    className="border-gold-300/60 text-gold-100 hover:bg-white/10"
                  >
                    {t.home.ctaSearchBrides}
                  </Button>
                </Link>
                <Link to="/member/grooms">
                  <Button
                    variant="outline"
                    size="lg"
                    className="border-gold-300/60 text-gold-100 hover:bg-white/10"
                  >
                    {t.home.ctaSearchGrooms}
                  </Button>
                </Link>
              </div>
            </div>

            {/* Quick Search Panel */}
            <div className="lg:col-span-5">
              <Card goldAccent className="p-6 bg-warm-white/95 dark:bg-stone-900 text-charcoal dark:text-stone-100">
                <div className="flex items-center gap-2 mb-4">
                  <Search className="h-5 w-5 text-maroon-700 dark:text-gold-400" />
                  <h2 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300">
                    {t.home.quickSearchTitle}
                  </h2>
                </div>

                <form onSubmit={handleQuickSearch} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-light mb-2">
                      {t.home.lookingFor}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setLookingFor('BRIDE')}
                        className={`rounded-xl py-2.5 text-sm font-semibold border transition ${
                          lookingFor === 'BRIDE'
                            ? 'bg-maroon-700 text-white border-maroon-700'
                            : 'border-stone-300 dark:border-stone-700 hover:bg-warm-cream dark:hover:bg-stone-800'
                        }`}
                      >
                        {t.home.bride}
                      </button>
                      <button
                        type="button"
                        onClick={() => setLookingFor('GROOM')}
                        className={`rounded-xl py-2.5 text-sm font-semibold border transition ${
                          lookingFor === 'GROOM'
                            ? 'bg-maroon-700 text-white border-maroon-700'
                            : 'border-stone-300 dark:border-stone-700 hover:bg-warm-cream dark:hover:bg-stone-800'
                        }`}
                      >
                        {t.home.groom}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">{t.home.ageRange} (Min)</label>
                      <input
                        type="number"
                        min={18}
                        max={70}
                        value={minAge}
                        onChange={(e) => setMinAge(e.target.value)}
                        className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">{t.home.ageRange} (Max)</label>
                      <input
                        type="number"
                        min={18}
                        max={75}
                        value={maxAge}
                        onChange={(e) => setMaxAge(e.target.value)}
                        className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">{t.home.district}</label>
                    <select
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-2 text-sm"
                    >
                      <option value="">All Tamil Districts & NRI</option>
                      {TAMIL_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <Button type="submit" size="lg" className="w-full">
                    <Search className="h-4 w-4" />
                    {t.common.search}
                  </Button>
                </form>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Recently Registered Sample Profiles */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <Badge variant="gold" className="mb-2">{t.common.sampleBadge}</Badge>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-maroon-700 dark:text-gold-300">
              {t.home.recentTitle}
            </h2>
            <p className="text-sm text-charcoal-muted dark:text-stone-400 mt-1">
              {t.home.recentSubtitle}
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/member/brides">
              <Button variant="outline" size="sm">{t.home.ctaSearchBrides}</Button>
            </Link>
            <Link to="/member/grooms">
              <Button variant="outline" size="sm">{t.home.ctaSearchGrooms}</Button>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {SAMPLE_PROFILES.slice(0, 6).map((profile) => (
            <ProfileCard
              key={profile.uid}
              profile={profile}
              onViewProfile={() =>
                navigate(profile.gender === 'FEMALE' ? '/member/brides' : '/member/grooms')
              }
            />
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-warm-cream/80 dark:bg-stone-900/60 border-y border-gold-300/30 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-maroon-700 dark:text-gold-300">
              {t.home.howTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                title: 'Register Profile & Horoscope',
                desc: 'Complete personal, career, family, and South Indian Rasi/Navamsam chart details.',
              },
              {
                step: '02',
                title: '₹100 Verified Payment',
                desc: 'Pay the transparent ₹100 registration fee via Razorpay with instant receipt.',
              },
              {
                step: '03',
                title: 'Admin Verification',
                desc: 'Moderators verify profile authenticity and issue your unique Matrimony ID.',
              },
              {
                step: '04',
                title: 'Private Contact Exchange',
                desc: 'Send interest requests; phone & WhatsApp unlock only on mutual acceptance.',
              },
            ].map((item) => (
              <Card key={item.step} className="p-6 space-y-3">
                <span className="inline-block font-serif text-2xl font-bold text-gold-600 dark:text-gold-400">
                  {item.step}
                </span>
                <h3 className="font-serif text-lg font-semibold text-charcoal dark:text-stone-100">
                  {item.title}
                </h3>
                <p className="text-sm text-charcoal-muted dark:text-stone-400 leading-relaxed">
                  {item.desc}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Membership Pricing & Benefits */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5">
          <Card goldAccent className="p-8 maroon-gradient text-white space-y-5">
            <Badge variant="gold" className="bg-gold-400 text-maroon-900">
              {t.nav.membership}
            </Badge>
            <h2 className="font-serif text-3xl font-bold text-gold-200">{t.home.pricingTitle}</h2>
            <p className="text-4xl font-serif font-bold text-white">₹100</p>
            <p className="text-sm text-stone-200 leading-relaxed">{t.home.pricingDesc}</p>
            <ul className="space-y-2.5 text-sm text-stone-100">
              {[
                'Unique Matrimony ID & Admin Verification Badge',
                'Traditional Rasi & Navamsam Chart Hosting',
                'Configurable Porutham & Partner Match Insights',
                'Privacy-Protected Contact & WhatsApp Controls',
              ].map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-gold-400 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
            <Link to="/register" className="block pt-2">
              <Button variant="secondary" size="lg" className="w-full">
                {t.home.ctaRegister}
              </Button>
            </Link>
          </Card>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-maroon-700 dark:text-gold-300">
            {t.home.benefitsTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {[
              {
                icon: <ShieldCheck className="h-6 w-6 text-maroon-700 dark:text-gold-400" />,
                title: 'Manual Admin Approval',
                desc: 'Only verified and approved profiles appear in Bride & Groom search results.',
              },
              {
                icon: <Lock className="h-6 w-6 text-maroon-700 dark:text-gold-400" />,
                title: 'Zero Public PII Leaks',
                desc: 'Mobile numbers, emails, and family addresses are never exposed in search listings.',
              },
              {
                icon: <Compass className="h-6 w-6 text-maroon-700 dark:text-gold-400" />,
                title: 'Traditional Rasi & Navamsam',
                desc: 'Authentic 12-house South Indian horoscope squares with configurable Porutham rules.',
              },
              {
                icon: <HeartHandshake className="h-6 w-6 text-maroon-700 dark:text-gold-400" />,
                title: 'Bilingual Tamil & English',
                desc: 'Built for both elders and younger generations with instant Tamil Unicode switching.',
              },
              {
                icon: <BadgeCheck className="h-6 w-6 text-maroon-700 dark:text-gold-400" />,
                title: 'Server-Verified Payments',
                desc: 'Razorpay orders and receipts verified server-side with zero hidden charges.',
              },
              {
                icon: <Users className="h-6 w-6 text-maroon-700 dark:text-gold-400" />,
                title: 'Community Safe Controls',
                desc: 'Built-in contact request consent, member blocking, and complaint moderation.',
              },
            ].map((b) => (
              <Card key={b.title} className="p-5 space-y-2">
                {b.icon}
                <h3 className="font-serif text-base font-semibold text-charcoal dark:text-stone-100">
                  {b.title}
                </h3>
                <p className="text-sm text-charcoal-muted dark:text-stone-400">{b.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials (Sample Content Clearly Labeled) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="space-y-2">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-maroon-700 dark:text-gold-300">
            {t.home.testimonialsTitle}
          </h2>
          <SampleDataBanner message={t.home.testimonialsSampleNote} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {SAMPLE_TESTIMONIALS.map((story) => (
            <Card key={story.id} className="p-6 space-y-3">
              <Badge variant="neutral">{t.common.sampleBadge}</Badge>
              <p className="text-sm sm:text-base italic text-charcoal dark:text-stone-200 leading-relaxed">
                “{lang === 'ta' ? story.quoteTa : story.quoteEn}”
              </p>
              <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-xs text-charcoal-light">
                <span className="font-semibold text-maroon-700 dark:text-gold-300">
                  {story.couple}
                </span>
                <span>{story.city}</span>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
};
