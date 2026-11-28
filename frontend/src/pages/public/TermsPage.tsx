import React from 'react';
import { Card } from '@/components/ui/Card';

export const TermsPage: React.FC = () => (
  <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-6">
    <h1 className="font-serif text-3xl font-bold text-maroon-700 dark:text-gold-300">
      Terms & Conditions
    </h1>
    <Card className="p-6 sm:p-8 space-y-5 text-sm leading-relaxed text-charcoal-muted dark:text-stone-300">
      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold text-charcoal dark:text-stone-100">
          1. Eligibility & Genuine Profiles
        </h2>
        <p>
          Members must be at least 18 years of age (or applicable legal marriageable age) and
          provide accurate personal, career, family, and horoscope information. Fake profiles or
          impersonation result in immediate suspension.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold text-charcoal dark:text-stone-100">
          2. Registration Fee & Approval
        </h2>
        <p>
          Payment of the ₹100 registration fee moves an application to Pending Approval after
          server-side verification. Profile publication requires administrator approval.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold text-charcoal dark:text-stone-100">
          3. Horoscope & Compatibility Disclaimer
        </h2>
        <p>
          Porutham results and recommendation percentages are provided strictly as informational
          aids based on configured rules and member preferences. Families should perform their own
          due diligence and consult qualified astrologers if desired; compatibility scores do not
          guarantee marital success.
        </p>
      </section>
    </Card>
  </div>
);
