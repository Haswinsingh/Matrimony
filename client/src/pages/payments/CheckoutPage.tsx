import { AxiosError } from 'axios';
import { CreditCard, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';

interface PlanItem {
  id: string;
  tier: 'FREE' | 'BASIC' | 'PREMIUM' | 'PREMIUM_PLUS';
  name: string;
  description: string;
  priceInr: number;
  durationDays: number;
  features: string[];
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export function CheckoutPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tier = (searchParams.get('tier') ?? 'PREMIUM') as PlanItem['tier'];
  const actionType = searchParams.get('action') ?? 'NEW';

  const [plan, setPlan] = useState<PlanItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    api
      .get('/memberships/plans')
      .then((res) => {
        const found = (res.data.data as PlanItem[]).find((p) => p.tier === tier);
        setPlan(found ?? null);
        if (!found) setError(t('common.errorDescription'));
      })
      .catch(() => setError(t('common.errorDescription')))
      .finally(() => setLoading(false));
  }, [tier, t]);

  const loadRazorpayScript = (): Promise<boolean> => {
    if (window.Razorpay) return Promise.resolve(true);
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleCheckout = async () => {
    if (!plan) return;
    setProcessing(true);
    setError(null);
    try {
      const orderRes = await api.post('/payments/create-order', {
        tier: plan.tier,
        actionType,
      });

      const orderData = orderRes.data.data;
      if (!orderData.requiresPayment) {
        navigate('/payment/success?tier=FREE');
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setError(t('payments.sdkLoadError'));
        setProcessing(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency,
        name: t('brand'),
        description: `${orderData.plan.name} Membership`,
        order_id: orderData.orderId,
        prefill: {
          name: user?.fullName ?? '',
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await api.post('/payments/verify', {
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            navigate(`/payment/success?tier=${plan.tier}`);
          } catch {
            navigate('/payment/failure');
          }
        },
        modal: {
          ondismiss: () => setProcessing(false),
        },
        theme: { color: '#6B1D2F' },
      });
      rzp.open();
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setError(axiosErr.response?.data?.message ?? t('common.errorDescription'));
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-lg mx-auto py-12 px-4">
        <LoadingSkeleton count={1} />
      </div>
    );
  }
  if (error && !plan) {
    return (
      <div className="max-w-lg mx-auto py-12 px-4">
        <ErrorState description={error} />
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto my-12 px-4">
      <div className="bg-white rounded-2xl border border-[#D4AF37]/40 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-2 text-[#6B1D2F]">
          <ShieldCheck className="w-6 h-6 text-[#D4AF37]" />
          <h1 className="text-2xl font-serif font-bold">{t('payments.checkoutTitle')}</h1>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {plan && (
          <div className="p-5 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/30 space-y-2">
            <p className="text-xs font-semibold uppercase text-[#6B1D2F]">{plan.tier}</p>
            <div className="flex items-baseline justify-between">
              <h2 className="text-xl font-serif font-bold">{plan.name}</h2>
              <span className="text-2xl font-bold text-[#6B1D2F]">₹{plan.priceInr}</span>
            </div>
            <p className="text-xs text-stone-600">{plan.description}</p>
            {plan.durationDays > 0 && (
              <p className="text-xs font-medium text-[#221F1F]">
                {t('payments.validityDays', { days: plan.durationDays })}
              </p>
            )}
          </div>
        )}

        <Button
          size="lg"
          className="w-full"
          isLoading={processing}
          onClick={() => void handleCheckout()}
        >
          <CreditCard className="w-4 h-4" />
          <span>{t('payments.payWithRazorpay')}</span>
        </Button>
      </div>
    </div>
  );
}
