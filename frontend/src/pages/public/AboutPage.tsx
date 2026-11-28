import React from 'react';
import { Link } from 'react-router-dom';
import { Award, HeartHandshake, ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

export const AboutPage: React.FC = () => (
  <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 space-y-10">
    <div className="space-y-3">
      <h1 className="font-serif text-3xl sm:text-4xl font-bold text-maroon-700 dark:text-gold-300">
        About Thirumana Sangamam
      </h1>
      <p className="text-base text-charcoal-muted dark:text-stone-300 leading-relaxed">
        Thirumana Sangamam (திருமண சங்கமம்) is a community-first Tamil matrimonial platform designed
        to unite traditional family values with modern privacy engineering.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[
        {
          icon: <ShieldCheck className="h-7 w-7 text-maroon-700 dark:text-gold-400" />,
          title: 'Privacy by Architecture',
          body: 'Personal contact numbers, emails, and home addresses are isolated in restricted records and unlocked only after mutual request acceptance.',
        },
        {
          icon: <HeartHandshake className="h-7 w-7 text-maroon-700 dark:text-gold-400" />,
          title: 'Respecting Tamil Traditions',
          body: 'Full Tamil and English support alongside structured South Indian Rasi and Navamsam charts and transparent Porutham evaluation.',
        },
        {
          icon: <Award className="h-7 w-7 text-maroon-700 dark:text-gold-400" />,
          title: 'Fair ₹100 Access',
          body: 'We keep matrimony accessible with a single ₹100 registration fee rather than expensive recurring subscription tiers.',
        },
      ].map((item) => (
        <Card key={item.title} className="p-6 space-y-3">
          {item.icon}
          <h2 className="font-serif text-lg font-semibold">{item.title}</h2>
          <p className="text-sm text-charcoal-muted dark:text-stone-400 leading-relaxed">
            {item.body}
          </p>
        </Card>
      ))}
    </div>

    <Card className="p-8 flex flex-col sm:flex-row items-center justify-between gap-4 bg-warm-cream/60 dark:bg-stone-900">
      <div>
        <h3 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300">
          Ready to begin your family’s search?
        </h3>
        <p className="text-sm text-charcoal-muted dark:text-stone-400">
          Complete the 8-step registration wizard at your own pace and save drafts anytime.
        </p>
      </div>
      <Link to="/register">
        <Button size="lg">Start Registration (₹100)</Button>
      </Link>
    </Card>
  </div>
);
