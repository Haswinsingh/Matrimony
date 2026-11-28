import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ConfirmationResult } from 'firebase/auth';
import { KeyRound, Mail, Phone, ShieldAlert, UserPlus } from 'lucide-react';
import { useI18n } from '@/i18n/I18nContext';
import { useAuth } from '@/context/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FormInput } from '@/components/ui/Input';
import { ErrorState, SampleDataBanner } from '@/components/ui/StateBlocks';

const emailLoginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const emailSignUpSchema = z.object({
  displayName: z.string().trim().min(2, 'Enter your full name (at least 2 characters)'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

const phoneSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number or +91 format'),
});

const resetSchema = z.object({
  email: z.string().email('Enter a valid email address'),
});

export const LoginPage: React.FC = () => {
  const { t } = useI18n();
  const {
    user,
    role,
    emailVerified,
    signInWithEmail,
    registerMemberWithEmail,
    sendOtpToPhone,
    confirmPhoneOtp,
    resendVerificationEmail,
    resetPassword,
    logout,
    isFirebaseConfigured,
    authNotice,
  } = useAuth();
  const navigate = useNavigate();

  const [memberPortal, setMemberPortal] = useState<'BRIDE' | 'GROOM'>('BRIDE');
  const [authMethod, setAuthMethod] = useState<'EMAIL' | 'SIGNUP' | 'OTP' | 'RESET'>('EMAIL');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  // Redirect already-signed-in active users away from login page
  useEffect(() => {
    if (!user) return;
    if (role === 'ADMIN') {
      navigate('/admin', { replace: true });
    } else if (role === 'BRIDE' || role === 'GROOM') {
      navigate('/member', { replace: true });
    }
  }, [user, role, navigate]);

  const emailForm = useForm<z.infer<typeof emailLoginSchema>>({
    resolver: zodResolver(emailLoginSchema),
  });
  const signUpForm = useForm<z.infer<typeof emailSignUpSchema>>({
    resolver: zodResolver(emailSignUpSchema),
  });
  const phoneForm = useForm<z.infer<typeof phoneSchema>>({
    resolver: zodResolver(phoneSchema),
  });
  const resetForm = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
  });

  const onEmailSubmit = async (values: z.infer<typeof emailLoginSchema>) => {
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const resolvedRole = await signInWithEmail(values.email, values.password);
      if (resolvedRole === 'ADMIN') {
        await logout();
        setErrorMsg('Administrator accounts must sign in through the dedicated Admin Login page.');
        return;
      }
      navigate('/member');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed.');
    }
  };

  const onEmailSignUp = async (values: z.infer<typeof emailSignUpSchema>) => {
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await registerMemberWithEmail(
        values.email,
        values.password,
        memberPortal,
        values.displayName
      );
      setInfoMsg(
        'Account created! A verification email has been sent to your inbox. Redirecting to your member dashboard...'
      );
      navigate('/member');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  const onSendOtp = async (values: z.infer<typeof phoneSchema>) => {
    if (resendCooldown > 0) return;
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await sendOtpToPhone(values.phone, 'recaptcha-login-container');
      setConfirmationResult(res);
      setResendCooldown(60);
      setInfoMsg('OTP sent to your mobile number (+91).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send OTP.');
    }
  };

  const onVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    setErrorMsg(null);
    setOtpLoading(true);
    try {
      await confirmPhoneOtp(confirmationResult, otpCode, memberPortal);
      navigate('/member');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid OTP code.');
    } finally {
      setOtpLoading(false);
    }
  };

  const onResetPassword = async (values: z.infer<typeof resetSchema>) => {
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await resetPassword(values.email);
      setInfoMsg('Password reset link sent to your email address.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send reset email.');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="font-serif text-3xl font-bold text-maroon-700 dark:text-gold-300">
          {t.auth.memberLoginTitle}
        </h1>
        <p className="text-sm text-charcoal-muted dark:text-stone-400">
          {t.auth.memberLoginSubtitle}
        </p>
      </div>

      {!isFirebaseConfigured && (
        <SampleDataBanner message="Firebase client config (.env.local) is not connected yet. Add VITE_FIREBASE_* keys to authenticate live." />
      )}

      {authNotice && <ErrorState message={authNotice} />}

      {user && user.email && !emailVerified && (
        <Card className="p-4 border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 text-xs space-y-2">
          <p className="font-semibold text-amber-900 dark:text-amber-200">
            Email not verified yet ({user.email})
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                await resendVerificationEmail();
                setInfoMsg('Verification email resent.');
              } catch (err) {
                setErrorMsg(err instanceof Error ? err.message : 'Failed to resend email.');
              }
            }}
          >
            Resend Verification Email
          </Button>
        </Card>
      )}

      <Card goldAccent className="p-6 space-y-5">
        {/* Bride / Groom selector (ADMIN never selectable here) */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-warm-cream dark:bg-stone-800 p-1">
          <button
            type="button"
            onClick={() => setMemberPortal('BRIDE')}
            className={`rounded-lg py-2 text-xs sm:text-sm font-semibold transition ${
              memberPortal === 'BRIDE'
                ? 'bg-maroon-700 text-white shadow-sm'
                : 'text-charcoal-muted dark:text-stone-300'
            }`}
          >
            {t.auth.brideTab}
          </button>
          <button
            type="button"
            onClick={() => setMemberPortal('GROOM')}
            className={`rounded-lg py-2 text-xs sm:text-sm font-semibold transition ${
              memberPortal === 'GROOM'
                ? 'bg-maroon-700 text-white shadow-sm'
                : 'text-charcoal-muted dark:text-stone-300'
            }`}
          >
            {t.auth.groomTab}
          </button>
        </div>

        {/* Auth method tabs */}
        <div className="flex border-b border-stone-200 dark:border-stone-800 text-xs sm:text-sm">
          <button
            type="button"
            onClick={() => {
              setAuthMethod('EMAIL');
              setErrorMsg(null);
            }}
            className={`flex-1 pb-2.5 font-medium inline-flex items-center justify-center gap-1 border-b-2 transition ${
              authMethod === 'EMAIL'
                ? 'border-maroon-700 text-maroon-700 dark:border-gold-400 dark:text-gold-300'
                : 'border-transparent text-charcoal-light'
            }`}
          >
            <Mail className="h-4 w-4" />
            {t.auth.emailTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMethod('SIGNUP');
              setErrorMsg(null);
            }}
            className={`flex-1 pb-2.5 font-medium inline-flex items-center justify-center gap-1 border-b-2 transition ${
              authMethod === 'SIGNUP'
                ? 'border-maroon-700 text-maroon-700 dark:border-gold-400 dark:text-gold-300'
                : 'border-transparent text-charcoal-light'
            }`}
          >
            <UserPlus className="h-4 w-4" />
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMethod('OTP');
              setErrorMsg(null);
            }}
            className={`flex-1 pb-2.5 font-medium inline-flex items-center justify-center gap-1 border-b-2 transition ${
              authMethod === 'OTP'
                ? 'border-maroon-700 text-maroon-700 dark:border-gold-400 dark:text-gold-300'
                : 'border-transparent text-charcoal-light'
            }`}
          >
            <Phone className="h-4 w-4" />
            {t.auth.otpTab}
          </button>
        </div>

        {errorMsg && <ErrorState message={errorMsg} />}
        {infoMsg && <SampleDataBanner message={infoMsg} />}

        {authMethod === 'EMAIL' && (
          <form onSubmit={emailForm.handleSubmit(onEmailSubmit)} className="space-y-4">
            <FormInput
              label={t.auth.emailLabel}
              type="email"
              required
              error={emailForm.formState.errors.email?.message}
              {...emailForm.register('email')}
            />
            <FormInput
              label={t.auth.passwordLabel}
              type="password"
              required
              error={emailForm.formState.errors.password?.message}
              {...emailForm.register('password')}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setAuthMethod('RESET')}
                className="text-xs font-medium text-maroon-700 dark:text-gold-400 hover:underline"
              >
                {t.auth.forgotPassword}
              </button>
            </div>
            <Button type="submit" className="w-full" loading={emailForm.formState.isSubmitting}>
              {t.auth.signIn} ({memberPortal === 'BRIDE' ? 'Bride' : 'Groom'})
            </Button>
          </form>
        )}

        {authMethod === 'SIGNUP' && (
          <form onSubmit={signUpForm.handleSubmit(onEmailSignUp)} className="space-y-4">
            <FormInput
              label="Full Name"
              required
              error={signUpForm.formState.errors.displayName?.message}
              {...signUpForm.register('displayName')}
            />
            <FormInput
              label={t.auth.emailLabel}
              type="email"
              required
              error={signUpForm.formState.errors.email?.message}
              {...signUpForm.register('email')}
            />
            <FormInput
              label={t.auth.passwordLabel}
              type="password"
              hint="Minimum 8 characters"
              required
              error={signUpForm.formState.errors.password?.message}
              {...signUpForm.register('password')}
            />
            <Button type="submit" className="w-full" loading={signUpForm.formState.isSubmitting}>
              Register {memberPortal === 'BRIDE' ? 'Bride' : 'Groom'} Account
            </Button>
          </form>
        )}

        {authMethod === 'OTP' && (
          <div className="space-y-4">
            <form onSubmit={phoneForm.handleSubmit(onSendOtp)} className="space-y-4">
              <FormInput
                label={t.auth.phoneLabel}
                placeholder="9876543210 or +919876543210"
                maxLength={13}
                required
                error={phoneForm.formState.errors.phone?.message}
                {...phoneForm.register('phone')}
              />
              <div id="recaptcha-login-container" />
              <Button
                type="submit"
                className="w-full"
                disabled={resendCooldown > 0}
                loading={phoneForm.formState.isSubmitting}
              >
                {resendCooldown > 0
                  ? `Resend OTP in ${resendCooldown}s`
                  : confirmationResult
                    ? 'Resend OTP'
                    : t.auth.sendOtp}
              </Button>
            </form>

            {confirmationResult && (
              <form
                onSubmit={onVerifyOtp}
                className="space-y-3 pt-3 border-t border-stone-200 dark:border-stone-800"
              >
                <FormInput
                  label={t.auth.otpLabel}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  maxLength={6}
                  required
                />
                <Button type="submit" variant="secondary" className="w-full" loading={otpLoading}>
                  {t.auth.verifyOtp}
                </Button>
              </form>
            )}
          </div>
        )}

        {authMethod === 'RESET' && (
          <form onSubmit={resetForm.handleSubmit(onResetPassword)} className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-maroon-700 dark:text-gold-300">
              <KeyRound className="h-4 w-4" />
              {t.auth.resetPasswordTitle}
            </div>
            <FormInput
              label={t.auth.emailLabel}
              type="email"
              required
              error={resetForm.formState.errors.email?.message}
              {...resetForm.register('email')}
            />
            <Button type="submit" className="w-full" loading={resetForm.formState.isSubmitting}>
              {t.auth.sendResetLink}
            </Button>
            <button
              type="button"
              onClick={() => setAuthMethod('EMAIL')}
              className="w-full text-center text-xs text-charcoal-light hover:underline"
            >
              {t.common.back}
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-2 text-center">
          <p className="text-xs text-charcoal-muted dark:text-stone-400">
            {t.auth.newMemberPrompt}
          </p>
          <Link to={`/register?role=${memberPortal}`} className="block">
            <Button variant="outline" className="w-full">
              {t.nav.register}
            </Button>
          </Link>
          <p className="inline-flex items-center justify-center gap-1 text-[11px] text-charcoal-light">
            <ShieldAlert className="h-3 w-3" />
            {t.auth.roleCannotBeAdminNote}
          </p>
        </div>
      </Card>
    </div>
  );
};
