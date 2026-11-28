import React from 'react';
import { Card } from '@/components/ui/Card';

export const PrivacyPolicyPage: React.FC = () => (
  <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-6">
    <h1 className="font-serif text-3xl font-bold text-maroon-700 dark:text-gold-300">
      Privacy Policy
    </h1>
    <Card className="p-6 sm:p-8 space-y-5 text-sm leading-relaxed text-charcoal-muted dark:text-stone-300">
      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold text-charcoal dark:text-stone-100">
          1. Separation of Public Profile & Private Contact Data
        </h2>
        <p>
          Mobile numbers, email addresses, exact street addresses, and WhatsApp details are stored
          in isolated private records accessible only to the account owner and authorized platform
          administrators. They are never returned in public or member search results.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold text-charcoal dark:text-stone-100">
          2. Explicit Contact Consent & WhatsApp Controls
        </h2>
        <p>
          Other approved members can only request contact. Contact details and WhatsApp links are
          shared solely when you explicitly accept a contact request and have not disabled contact
          visibility or blocked the requester.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-serif text-lg font-semibold text-charcoal dark:text-stone-100">
          3. Payment Security
        </h2>
        <p>
          All ₹100 registration payments are processed through Razorpay. We do not store card, UPI,
          or bank credentials on our servers. Only Razorpay order IDs, payment IDs, and verified
          receipt numbers are stored for audit and support.
        </p>
      </section>
    </Card>
  </div>
);
