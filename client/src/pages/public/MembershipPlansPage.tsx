import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { SectionHeading } from '../../components/ui/SectionHeading';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';

interface ApiPlan {
  tier: string;
  name: string;
  priceInr: number;
  durationDays: number;
  features: string[];
}

export function MembershipPlansPage() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const [apiPlans, setApiPlans] = useState<ApiPlan[] | null>(null);

  useEffect(() => {
    api
      .get('/memberships/plans')
      .then((res) => {
        if (Array.isArray(res.data?.data) && res.data.data.length > 0) {
          setApiPlans(res.data.data);
        }
      })
      .catch(() => {});
  }, []);

  const fallbackPlans = [
    {
      tier: 'FREE',
      name: t('plans.free.name'),
      price: t('plans.free.price'),
      featured: false,
      features: [t('plans.free.f1'), t('plans.free.f2'), t('plans.free.f3'), t('plans.free.f4')],
    },
    {
      tier: 'BASIC',
      name: t('plans.basic.name'),
      price: t('plans.basic.price'),
      featured: false,
      features: [
        t('plans.basic.f1'),
        t('plans.basic.f2'),
        t('plans.basic.f3'),
        t('plans.basic.f4'),
      ],
    },
    {
      tier: 'PREMIUM',
      name: t('plans.premium.name'),
      price: t('plans.premium.price'),
      featured: true,
      features: [
        t('plans.premium.f1'),
        t('plans.premium.f2'),
        t('plans.premium.f3'),
        t('plans.premium.f4'),
      ],
    },
    {
      tier: 'PREMIUM_PLUS',
      name: t('plans.premiumPlus.name'),
      price: t('plans.premiumPlus.price'),
      featured: false,
      features: [
        t('plans.premiumPlus.f1'),
        t('plans.premiumPlus.f2'),
        t('plans.premiumPlus.f3'),
        t('plans.premiumPlus.f4'),
      ],
    },
  ];

  const plans = apiPlans
    ? apiPlans.map((p) => ({
        tier: p.tier,
        name: p.name,
        price: `₹${p.priceInr.toLocaleString('en-IN')}`,
        featured: p.tier === 'PREMIUM',
        features: p.features,
      }))
    : fallbackPlans;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <SectionHeading title={t('plans.title')} subtitle={t('plans.subtitle')} />

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {plans.map((plan) => (
          <div
            key={plan.tier}
            className={`rounded-2xl p-6 flex flex-col justify-between space-y-6 ${
              plan.featured
                ? 'bg-[#6B1D2F] text-white border-2 border-[#D4AF37] shadow-lg'
                : 'bg-white text-[#221F1F] border border-[#D4AF37]/30 shadow-sm'
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-xl font-bold">{plan.name}</h3>
                {plan.featured && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#D4AF37] text-[#221F1F] text-[11px] font-bold">
                    {t('plans.popular')}
                  </span>
                )}
              </div>

              <div>
                <span className="text-3xl font-bold">{plan.price}</span>
                {plan.tier !== 'FREE' && (
                  <span className="text-xs opacity-75 ml-1">{t('plans.perMonth')}</span>
                )}
              </div>

              <ul className="space-y-2.5 text-sm">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <Check
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        plan.featured ? 'text-[#D4AF37]' : 'text-[#6B1D2F]'
                      }`}
                    />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              to={isAuthenticated ? `/checkout?tier=${plan.tier}` : '/register'}
              className="block"
            >
              <Button
                variant={plan.featured ? 'secondary' : 'outline'}
                size="md"
                className="w-full"
              >
                {t('plans.choosePlan')}
              </Button>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
