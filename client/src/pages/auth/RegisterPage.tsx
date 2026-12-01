import { zodResolver } from '@hookform/resolvers/zod';
import { AxiosError } from 'axios';
import { motion } from 'framer-motion';
import { CheckCircle2, ShieldCheck, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { GlassPanel } from '../../components/ui/Glass';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../contexts/AuthContext';
import { registerFormSchema, type RegisterFormValues } from '../../validations/auth';

export function RegisterPage() {
  const { t } = useTranslation();
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      gender: 'FEMALE',
    },
  });

  const selectedGender = watch('gender');

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerUser({
        fullName: values.fullName,
        email: values.email,
        mobile: values.mobile,
        password: values.password,
        gender: values.gender,
      });
      navigate('/verify-account');
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setServerError(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="max-w-5xl mx-auto my-10 sm:my-14 px-4"
    >
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="hidden lg:flex lg:col-span-5 glass-brand rounded-[28px] p-8 text-white flex-col justify-between relative overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-[#D9A441]/25 blur-3xl pointer-events-none"
          />
          <div className="space-y-4 relative z-10">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-[#F4D078]">
              <ShieldCheck className="w-4 h-4" />
              {t('hero.badge')}
            </span>
            <h2 className="text-3xl font-serif font-bold leading-tight">
              {t('auth.registerTitle')}
            </h2>
            <p className="text-sm text-white/80 leading-relaxed">{t('auth.registerSubtitle')}</p>
          </div>

          <div className="space-y-3 relative z-10">
            {[t('home.step1Title'), t('home.step2Title'), t('home.step3Title')].map((item) => (
              <div
                key={item}
                className="flex items-center gap-2.5 text-xs text-white/90 bg-white/10 backdrop-blur-md px-3.5 py-2.5 rounded-xl border border-white/15"
              >
                <CheckCircle2 className="w-4 h-4 text-[#F4D078] shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7">
          <GlassPanel className="p-6 sm:p-9">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#8B2452]/10 flex items-center justify-center text-[#8B2452]">
                <UserPlus className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
                  {t('auth.registerTitle')}
                </h1>
                <p className="text-xs sm:text-sm text-[#77717D]">{t('auth.registerSubtitle')}</p>
              </div>
            </div>

            {serverError && (
              <div
                role="alert"
                className="mt-5 p-3.5 rounded-xl bg-red-50/90 border border-red-200 text-sm text-red-700"
              >
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#25212A] mb-2">
                  {t('auth.profileFor')}
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {(['FEMALE', 'MALE'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setValue('gender', g)}
                      className={`py-2.5 px-4 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${selectedGender === g
                          ? 'bg-[#8B2452] text-white border-[#8B2452] shadow-sm'
                          : 'glass-subtle text-[#25212A] border-white/80 hover:border-[#8B2452]/40'
                        }`}
                    >
                      {g === 'MALE' ? t('auth.groom') : t('auth.bride')}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-[#77717B]">
                  {selectedGender === 'MALE'
                    ? 'Creates a Groom account for the Male Member Portal.'
                    : 'Creates a Bride account for the Female Member Portal.'}
                </p>
              </div>

              <Input
                label={t('auth.fullName')}
                error={errors.fullName?.message}
                {...register('fullName')}
              />

              <div className="grid sm:grid-cols-2 gap-4">
                <Input
                  label={t('auth.email')}
                  type="email"
                  error={errors.email?.message}
                  {...register('email')}
                />

                <Input
                  label={t('auth.mobile')}
                  type="tel"
                  placeholder="+919876543210"
                  error={errors.mobile?.message}
                  {...register('mobile')}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <Input
                  label={t('auth.password')}
                  type="password"
                  error={errors.password?.message}
                  {...register('password')}
                />

                <Input
                  label={t('auth.confirmPassword')}
                  type="password"
                  error={errors.confirmPassword?.message}
                  {...register('confirmPassword')}
                />
              </div>

              <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
                {isSubmitting ? t('auth.creatingAccount') : t('auth.createAccount')}
              </Button>
            </form>

            <p className="text-sm text-center text-[#77717D] mt-6">
              {t('auth.haveAccount')}{' '}
              <Link to="/login" className="text-[#8B2452] font-semibold hover:underline">
                {t('auth.signIn')}
              </Link>
              {' · '}
              <Link to="/login/female" className="text-[#8B2452] font-medium hover:underline">
                Female Portal
              </Link>
              {' · '}
              <Link to="/login/male" className="text-[#8B2452] font-medium hover:underline">
                Male Portal
              </Link>
            </p>
          </GlassPanel>
        </div>
      </div>
    </motion.div>
  );
}
