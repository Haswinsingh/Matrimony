import { zodResolver } from '@hookform/resolvers/zod';
import { AxiosError } from 'axios';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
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
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-lg mx-auto my-12 px-4"
    >
      <div className="bg-white rounded-2xl shadow-sm border border-[#D4AF37]/30 p-6 sm:p-8">
        <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
          {t('auth.registerTitle')}
        </h1>
        <p className="text-sm text-[#221F1F]/70 mt-1">{t('auth.registerSubtitle')}</p>

        {serverError && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#221F1F] mb-2">
              {t('auth.profileFor')}
            </label>
            <div className="grid grid-cols-2 gap-3">
              {(['FEMALE', 'MALE'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setValue('gender', g)}
                  className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                    selectedGender === g
                      ? 'bg-[#6B1D2F] text-white border-[#6B1D2F]'
                      : 'bg-[#FAF6F0] text-[#221F1F] border-[#D4AF37]/40 hover:border-[#6B1D2F]'
                  }`}
                >
                  {g === 'MALE' ? t('auth.groom') : t('auth.bride')}
                </button>
              ))}
            </div>
          </div>

          <Input
            label={t('auth.fullName')}
            error={errors.fullName?.message}
            {...register('fullName')}
          />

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

          <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
            {isSubmitting ? t('auth.creatingAccount') : t('auth.createAccount')}
          </Button>
        </form>

        <p className="text-sm text-center text-[#221F1F]/70 mt-5">
          {t('auth.haveAccount')}{' '}
          <Link to="/login" className="text-[#6B1D2F] font-semibold hover:underline">
            {t('auth.signIn')}
          </Link>
        </p>
      </div>
    </motion.div>
  );
}
