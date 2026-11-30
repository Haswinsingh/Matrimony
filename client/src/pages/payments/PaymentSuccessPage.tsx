import { CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';

export function PaymentSuccessPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const tier = params.get('tier') ?? 'PREMIUM';

  return (
    <div className="max-w-lg mx-auto my-14 px-4">
      <div className="bg-white rounded-2xl border border-[#D4AF37]/40 p-8 text-center space-y-5 shadow-sm">
        <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
        <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
          {t('payments.successTitle')}
        </h1>
        <p className="text-sm text-[#221F1F]/80">
          {t('payments.successDesc', { tier })}
        </p>
        <div className="flex justify-center gap-3">
          <Link to="/dashboard/membership">
            <Button>{t('payments.viewMembership')}</Button>
          </Link>
          <Link to="/dashboard">
            <Button variant="outline">{t('auth.continueDashboard')}</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
