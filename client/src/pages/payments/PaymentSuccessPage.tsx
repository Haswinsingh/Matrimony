import { CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { GlassPanel } from '../../components/ui/Glass';

export function PaymentSuccessPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const tier = params.get('tier') ?? 'PREMIUM';

  return (
    <div className="max-w-lg mx-auto my-14 px-4">
      <GlassPanel className="p-8 sm:p-10 text-center space-y-5">
        <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
        <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
          {t('payments.successTitle')}
        </h1>
        <p className="text-sm text-[#77717D]">{t('payments.successDesc', { tier })}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/dashboard/membership">
            <Button>{t('payments.viewMembership')}</Button>
          </Link>
          <Link to="/dashboard">
            <Button variant="outline">{t('auth.continueDashboard')}</Button>
          </Link>
        </div>
      </GlassPanel>
    </div>
  );
}
