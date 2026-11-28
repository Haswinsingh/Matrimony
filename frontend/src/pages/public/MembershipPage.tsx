import React from 'react';
import { Link } from 'react-router-dom';
import { Check, ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

export const MembershipPage: React.FC = () => (
  <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
    <div className="text-center space-y-2">
      <Badge variant="gold">Transparent Pricing</Badge>
      <h1 className="font-serif text-3xl sm:text-4xl font-bold text-maroon-700 dark:text-gold-300">
        One Simple Membership Plan
      </h1>
      <p className="text-charcoal-muted dark:text-stone-300 max-w-xl mx-auto">
        No confusing Gold/Platinum tiers or auto-renewals. One ₹100 registration fee covers profile
        verification and full platform access.
      </p>
    </div>

    <Card goldAccent className="p-8 max-w-lg mx-auto space-y-6">
      <div className="flex items-baseline justify-between border-b border-stone-200 dark:border-stone-800 pb-5">
        <div>
          <h2 className="font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
            Community Member
          </h2>
          <p className="text-xs text-charcoal-light">One-time verification & registration</p>
        </div>
        <div className="text-right">
          <span className="font-serif text-4xl font-bold text-charcoal dark:text-white">₹100</span>
          <span className="block text-xs text-charcoal-light">INR (Inclusive)</span>
        </div>
      </div>

      <ul className="space-y-3 text-sm">
        {[
          'Unique Matrimony ID generated after server-verified payment',
          'Full 8-step profile with photos & Jathagam PDF upload',
          'Traditional South Indian Rasi & Navamsam chart display',
          'Access to Bride & Groom search with multi-criteria filters',
          'Shortlist favourites, view match scores & send contact requests',
          'Server-generated payment receipt & audit-verified profile badge',
        ].map((item) => (
          <li key={item} className="flex items-start gap-2.5">
            <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <div className="rounded-xl bg-warm-cream dark:bg-stone-800 p-3.5 text-xs text-charcoal-muted dark:text-stone-300 flex items-start gap-2">
        <ShieldCheck className="h-4 w-4 text-maroon-700 dark:text-gold-400 shrink-0 mt-0.5" />
        <span>
          Profiles enter Pending Approval after Razorpay payment verification and become searchable
          once approved by an administrator.
        </span>
      </div>

      <Link to="/register" className="block">
        <Button size="lg" className="w-full">
          Register Now for ₹100
        </Button>
      </Link>
    </Card>
  </div>
);
