import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, Heart, MessageSquareHeart, ShieldCheck, Sparkles } from 'lucide-react';
import { useI18n } from '@/i18n/I18nContext';
import { SAMPLE_PROFILES } from '@/data/sampleData';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ProfileCard } from '@/components/ui/ProfileCard';

export const MemberOverviewPage: React.FC = () => {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-maroon-700 dark:text-gold-300">
            {t.member.dashboardTitle}
          </h1>
          <p className="text-sm text-charcoal-muted dark:text-stone-400">
            Manage your profile, horoscope matches, shortlisted profiles, and privacy settings.
          </p>
        </div>
        <Link to="/register">
          <Button variant="secondary" size="sm">
            Complete Registration Wizard
          </Button>
        </Link>
      </div>

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-charcoal-light">Profile Status</span>
            <ShieldCheck className="h-4 w-4 text-maroon-700 dark:text-gold-400" />
          </div>
          <Badge variant="amber">DRAFT / PREVIEW</Badge>
          <p className="text-xs text-charcoal-muted dark:text-stone-400">
            Matrimony ID assigned upon ₹100 payment verification.
          </p>
        </Card>

        <Card className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-charcoal-light">Recommended Matches</span>
            <Sparkles className="h-4 w-4 text-gold-500" />
          </div>
          <p className="font-serif text-2xl font-bold">3</p>
          <Link to="/member/matches" className="text-xs text-maroon-700 dark:text-gold-300 hover:underline">
            View compatibility breakdown →
          </Link>
        </Card>

        <Card className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-charcoal-light">Shortlisted</span>
            <Heart className="h-4 w-4 text-maroon-700 dark:text-gold-400" />
          </div>
          <p className="font-serif text-2xl font-bold">2</p>
          <Link to="/member/shortlisted" className="text-xs text-maroon-700 dark:text-gold-300 hover:underline">
            Review favourites →
          </Link>
        </Card>

        <Card className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-charcoal-light">Pending Requests</span>
            <MessageSquareHeart className="h-4 w-4 text-maroon-700 dark:text-gold-400" />
          </div>
          <p className="font-serif text-2xl font-bold">1</p>
          <Link to="/member/requests" className="text-xs text-maroon-700 dark:text-gold-300 hover:underline">
            Manage contact privacy →
          </Link>
        </Card>
      </div>

      {/* Recently Viewed (Sample) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300">
            Recently Viewed (Sample Layout)
          </h2>
          <Link to="/member/notifications" className="inline-flex items-center gap-1 text-xs font-medium text-maroon-700 dark:text-gold-300">
            <Bell className="h-3.5 w-3.5" />
            View notifications
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SAMPLE_PROFILES.slice(0, 3).map((p) => (
            <ProfileCard key={p.uid} profile={p} />
          ))}
        </div>
      </div>
    </div>
  );
};
