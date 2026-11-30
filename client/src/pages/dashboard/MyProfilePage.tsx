import { zodResolver } from '@hookform/resolvers/zod';
import { AxiosError } from 'axios';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Select } from '../../components/ui/Select';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';

const editProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  dateOfBirth: z.string().optional(),
  heightCm: z.coerce.number().min(120).max(230).optional(),
  weightKg: z.coerce.number().min(30).max(200).optional().or(z.literal('')),
  maritalStatus: z.enum(['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'AWAITING_DIVORCE']),
  religion: z.string().trim().min(2),
  caste: z.string().trim().min(2),
  subCaste: z.string().trim().optional(),
  motherTongue: z.string().trim().min(2),
  nativePlace: z.string().trim().optional(),
  nativeDistrict: z.string().trim().optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  country: z.string().trim().optional(),
  educationLevel: z.string().trim().optional(),
  education: z.string().trim().optional(),
  college: z.string().trim().optional(),
  occupation: z.string().trim().optional(),
  company: z.string().trim().optional(),
  annualIncomeInr: z.coerce.number().min(0).default(0),
  workLocation: z.string().trim().optional(),
  fatherName: z.string().trim().optional(),
  fatherOccupation: z.string().trim().optional(),
  motherName: z.string().trim().optional(),
  motherOccupation: z.string().trim().optional(),
  familyType: z.enum(['NUCLEAR', 'JOINT']).optional(),
  familyStatus: z.enum(['MIDDLE_CLASS', 'UPPER_MIDDLE', 'AFFLUENT']).optional(),
  aboutMe: z.string().trim().max(1000).optional(),
});

type EditProfileValues = z.infer<typeof editProfileSchema>;

export function MyProfilePage() {
  const { t } = useTranslation();
  const { refreshUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [completion, setCompletion] = useState(0);

  const form = useForm<EditProfileValues>({
    resolver: zodResolver(editProfileSchema),
  });

  const loadProfile = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/profiles/me');
      const p = res.data.data;
      setCompletion(p.profileCompletion ?? 0);
      form.reset({
        fullName: p.fullName ?? '',
        dateOfBirth: p.dateOfBirth ?? '',
        heightCm: p.heightCm ?? 165,
        weightKg: p.weightKg ?? '',
        maritalStatus: p.maritalStatus ?? 'NEVER_MARRIED',
        religion: p.religion ?? 'Hindu',
        caste: p.caste ?? '',
        subCaste: p.subCaste ?? '',
        motherTongue: p.motherTongue ?? 'Tamil',
        nativePlace: p.nativePlace ?? '',
        nativeDistrict: p.nativeDistrict ?? '',
        city: p.currentLocation?.city ?? '',
        state: p.currentLocation?.state ?? '',
        country: p.currentLocation?.country ?? 'India',
        educationLevel: p.educationLevel ?? '',
        education: p.education ?? '',
        college: p.college ?? '',
        occupation: p.occupation ?? '',
        company: p.company ?? '',
        annualIncomeInr: p.annualIncomeInr ?? 0,
        workLocation: p.workLocation ?? '',
        fatherName: p.familyDetails?.fatherName ?? '',
        fatherOccupation: p.familyDetails?.fatherOccupation ?? '',
        motherName: p.familyDetails?.motherName ?? '',
        motherOccupation: p.familyDetails?.motherOccupation ?? '',
        familyType: p.familyDetails?.familyType ?? 'NUCLEAR',
        familyStatus: p.familyDetails?.familyStatus ?? 'MIDDLE_CLASS',
        aboutMe: p.aboutMe ?? '',
      });
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = async (vals: EditProfileValues) => {
    try {
      const res = await api.patch('/profiles/me', {
        fullName: vals.fullName,
        ...(vals.dateOfBirth ? { dateOfBirth: vals.dateOfBirth } : {}),
        heightCm: vals.heightCm,
        ...(vals.weightKg !== '' && vals.weightKg !== undefined
          ? { weightKg: Number(vals.weightKg) }
          : {}),
        maritalStatus: vals.maritalStatus,
        religion: vals.religion,
        caste: vals.caste,
        subCaste: vals.subCaste,
        motherTongue: vals.motherTongue,
        nativePlace: vals.nativePlace,
        nativeDistrict: vals.nativeDistrict,
        currentLocation: {
          city: vals.city,
          state: vals.state,
          country: vals.country,
        },
        educationLevel: vals.educationLevel,
        education: vals.education,
        college: vals.college,
        occupation: vals.occupation,
        company: vals.company,
        annualIncomeInr: vals.annualIncomeInr,
        workLocation: vals.workLocation,
        familyDetails: {
          fatherName: vals.fatherName,
          fatherOccupation: vals.fatherOccupation,
          motherName: vals.motherName,
          motherOccupation: vals.motherOccupation,
          familyType: vals.familyType,
          familyStatus: vals.familyStatus,
        },
        aboutMe: vals.aboutMe,
      });
      setCompletion(res.data.data.profileCompletion ?? completion);
      await refreshUser();
      setToast({ type: 'success', text: t('dash.profile.saved') });
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    }
  };

  if (loading) return <LoadingSkeleton count={3} />;
  if (error) return <ErrorState onRetry={() => void loadProfile()} />;

  return (
    <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">
          {t('dash.nav.profile')}
        </h1>
        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#FAF6F0] border border-[#D4AF37]/40 text-[#6B1D2F]">
          {t('reg.completionLabel', { percent: completion })}
        </span>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid sm:grid-cols-2 gap-4">
          <Input
            label={t('auth.fullName')}
            error={form.formState.errors.fullName?.message}
            {...form.register('fullName')}
          />
          <Input label={t('reg.dob')} type="date" {...form.register('dateOfBirth')} />
          <Input label={t('reg.heightCm')} type="number" {...form.register('heightCm')} />
          <Input label={t('reg.weightKg')} type="number" {...form.register('weightKg')} />
          <Select
            label={t('reg.maritalStatus')}
            options={[
              { value: 'NEVER_MARRIED', label: t('reg.neverMarried') },
              { value: 'DIVORCED', label: t('reg.divorced') },
              { value: 'WIDOWED', label: t('reg.widowed') },
              { value: 'AWAITING_DIVORCE', label: t('reg.awaitingDivorce') },
            ]}
            {...form.register('maritalStatus')}
          />
          <Input label={t('reg.religion')} {...form.register('religion')} />
          <Input label={t('reg.caste')} {...form.register('caste')} />
          <Input label={t('reg.motherTongue')} {...form.register('motherTongue')} />
          <Input label={t('reg.nativeDistrict')} {...form.register('nativeDistrict')} />
          <Input label={t('reg.city')} {...form.register('city')} />
          <Input label={t('reg.state')} {...form.register('state')} />
          <Input label={t('reg.country')} {...form.register('country')} />
          <Input label={t('reg.qualification')} {...form.register('education')} />
          <Input label={t('reg.occupation')} {...form.register('occupation')} />
          <Input label={t('reg.company')} {...form.register('company')} />
          <Input
            label={t('reg.annualIncome')}
            type="number"
            {...form.register('annualIncomeInr')}
          />
          <Input label={t('reg.fatherOccupation')} {...form.register('fatherOccupation')} />
          <Input label={t('reg.motherOccupation')} {...form.register('motherOccupation')} />
        </div>

        <div className="space-y-1">
          <label className="block text-sm font-medium text-[#221F1F]">
            {t('dash.profile.aboutMe')}
          </label>
          <textarea
            rows={4}
            {...form.register('aboutMe')}
            className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 text-sm"
          />
        </div>

        <div className="flex justify-end">
          <Button type="submit" isLoading={form.formState.isSubmitting} size="lg">
            {t('dash.saveChanges')}
          </Button>
        </div>
      </form>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
