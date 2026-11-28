import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

const STEPS = [
  {
    num: '1',
    title: 'Sign Up as Bride or Groom',
    desc: 'Create an account with Email or Mobile OTP. Accounts are strictly scoped to member roles.',
  },
  {
    num: '2',
    title: 'Complete the 8-Step Matrimonial Form',
    desc: 'Enter personal, career, family, Rasi & Navamsam horoscope details, photos, and partner preferences. Save draft anytime.',
  },
  {
    num: '3',
    title: 'Pay ₹100 Registration Fee via Razorpay',
    desc: 'Payments are verified on our secure backend via HMAC signature & webhook checks before issuing your Matrimony ID.',
  },
  {
    num: '4',
    title: 'Administrator Review & Approval',
    desc: 'Every submitted profile undergoes administrator review. Only approved profiles become discoverable in search.',
  },
  {
    num: '5',
    title: 'Explore Matches & Send Contact Requests',
    desc: 'Filter Brides or Grooms, review Porutham compatibility insights, shortlist favourites, and request contact with mutual consent.',
  },
];

export const HowItWorksPage: React.FC = () => (
  <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
    <div>
      <h1 className="font-serif text-3xl sm:text-4xl font-bold text-maroon-700 dark:text-gold-300">
        How It Works
      </h1>
      <p className="mt-2 text-charcoal-muted dark:text-stone-300">
        A clear, verified 5-stage journey from registration to family conversation.
      </p>
    </div>

    <div className="space-y-4">
      {STEPS.map((s) => (
        <Card key={s.num} className="p-6 flex items-start gap-4">
          <div className="h-10 w-10 shrink-0 rounded-full maroon-gradient text-gold-300 font-serif font-bold flex items-center justify-center">
            {s.num}
          </div>
          <div className="space-y-1">
            <h2 className="font-serif text-lg font-semibold flex items-center gap-2">
              {s.title}
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </h2>
            <p className="text-sm text-charcoal-muted dark:text-stone-400">{s.desc}</p>
          </div>
        </Card>
      ))}
    </div>

    <div className="pt-2">
      <Link to="/register">
        <Button size="lg">Begin 8-Step Registration</Button>
      </Link>
    </div>
  </div>
);
