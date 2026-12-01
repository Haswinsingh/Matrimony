import { XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { GlassPanel } from '../../components/ui/Glass';

export function PaymentFailurePage() {
  const { t } = useTranslation();

  return (
    <div className="max-w-lg mx-auto my-14 px-4">
      <GlassPanel className="border-red-200/80 p-8 sm:p-10 text-center space-y-5">
        <XCircle className="w-14 h-14 text-red-600 mx-auto" />
        <h1 className="text-2xl font-serif font-bold text-[#25212A]">
          {t('payments.failureTitle')}
        </h1>
        <p className="text-sm text-[#77717D]">{t('payments.failureDesc')}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/plans">
            <Button>{t('payments.tryAgain')}</Button>
          </Link>
          <Link to="/dashboard">
            <Button variant="outline">{t('auth.continueDashboard')}</Button>
          </Link>
        </div>
      </GlassPanel>
    </div>
  );
}
