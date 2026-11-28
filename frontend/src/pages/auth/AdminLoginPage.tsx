import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lock, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/i18n/I18nContext';
import { useAuth } from '@/context/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FormInput } from '@/components/ui/Input';
import { ErrorState, SampleDataBanner } from '@/components/ui/StateBlocks';

const adminLoginSchema = z.object({
  email: z.string().email('Enter a valid administrator email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const AdminLoginPage: React.FC = () => {
  const { t } = useI18n();
  const {
    user,
    role,
    adminActive,
    signInWithEmail,
    verifyAdminSession,
    logout,
    isFirebaseConfigured,
  } = useAuth();
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user && role === 'ADMIN' && adminActive) {
      navigate('/admin', { replace: true });
    }
  }, [user, role, adminActive, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof adminLoginSchema>>({
    resolver: zodResolver(adminLoginSchema),
  });

  const onSubmit = async (values: z.infer<typeof adminLoginSchema>) => {
    setErrorMsg(null);
    try {
      await signInWithEmail(values.email, values.password);
      const isAdmin = await verifyAdminSession();
      if (!isAdmin) {
        await logout();
        setErrorMsg(
          'Access denied: this account does not have active ADMIN custom claims and an active admins record.'
        );
        return;
      }
      navigate('/admin');
    } catch (err) {
      await logout();
      setErrorMsg(err instanceof Error ? err.message : 'Admin authentication failed.');
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <div className="mx-auto h-12 w-12 rounded-2xl maroon-gradient text-gold-300 flex items-center justify-center shadow-gold">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
            {t.auth.adminLoginTitle}
          </h1>
          <p className="text-xs text-charcoal-muted dark:text-stone-400">
            {t.auth.adminLoginSubtitle}
          </p>
        </div>

        <Card goldAccent className="p-6 space-y-4">
          <SampleDataBanner message={t.auth.adminAccessNotice} />

          {!isFirebaseConfigured && (
            <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-warm-cream/60 dark:bg-stone-800 p-3 text-xs text-charcoal-muted dark:text-stone-300">
              Firebase is not yet configured in <code>.env.local</code>. You can inspect the{' '}
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="font-semibold text-maroon-700 dark:text-gold-300 underline"
              >
                Admin UI Visual Preview
              </button>{' '}
              using clearly marked sample data.
            </div>
          )}

          {errorMsg && <ErrorState message={errorMsg} />}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <FormInput
              label="Administrator Email"
              type="email"
              required
              error={errors.email?.message}
              {...register('email')}
            />
            <FormInput
              label="Password"
              type="password"
              required
              error={errors.password?.message}
              {...register('password')}
            />
            <Button type="submit" className="w-full" loading={isSubmitting}>
              <Lock className="h-4 w-4" />
              Authenticate to Admin Console
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
};
