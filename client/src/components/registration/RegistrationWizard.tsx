import { zodResolver } from '@hookform/resolvers/zod';
import { AxiosError } from 'axios';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FileText,
  ImagePlus,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import {
  TAMIL_NAKSHATRAS,
  TAMIL_RASIS,
  step2Schema,
  step3Schema,
  step4Schema,
  step5Schema,
  step6Schema,
} from '../../validations/registration';
import { Button } from '../ui/Button';
import { ErrorState } from '../ui/ErrorState';
import { Input } from '../ui/Input';
import { LoadingSkeleton } from '../ui/LoadingSkeleton';
import { Select } from '../ui/Select';
import { StepProgress } from './StepProgress';

export interface RegistrationStatusData {
  matrimonyId: string;
  fullName: string;
  gender: 'MALE' | 'FEMALE';
  registrationStep: number;
  registrationCompleted: boolean;
  approvalStatus: string;
  profileCompletion: number;
  personalDetails?: {
    dateOfBirth?: string;
    age?: number;
    heightCm?: number;
    weightKg?: number;
    physicalStatus?: 'NORMAL' | 'DIFFERENTLY_ABLED';
    maritalStatus?: 'NEVER_MARRIED' | 'DIVORCED' | 'WIDOWED' | 'AWAITING_DIVORCE';
    religion?: string;
    caste?: string;
    subCaste?: string;
    motherTongue?: string;
    nativePlace?: string;
    nativeDistrict?: string;
    currentLocation?: {
      city?: string;
      district?: string;
      state?: string;
      country: string;
    };
  };
  educationCareer?: {
    educationLevel?: string;
    education?: string;
    college?: string;
    occupation?: string;
    company?: string;
    annualIncomeInr?: number;
    workLocation?: string;
  };
  familyDetails?: {
    fatherName?: string;
    fatherOccupation?: string;
    motherName?: string;
    motherOccupation?: string;
    brothersCount?: number;
    sistersCount?: number;
    familyType?: 'NUCLEAR' | 'JOINT';
    familyStatus?: 'MIDDLE_CLASS' | 'UPPER_MIDDLE' | 'AFFLUENT';
    familyDescription?: string;
  };
  horoscopeDetails?: {
    rasi: (typeof TAMIL_RASIS)[number];
    nakshatra: (typeof TAMIL_NAKSHATRAS)[number];
    lagnam?: string;
    dosham: 'NONE' | 'SEVVAI' | 'RAHU_KETU' | 'KALASARPA' | 'OTHER';
    birthDate: string;
    birthTime: string;
    birthPlace: string;
    horoscopeDocumentUrl?: string;
  };
  partnerPreferences?: {
    ageRange: { min: number; max: number };
    heightRangeCm: { min: number; max: number };
    maritalStatuses: string[];
    religions: string[];
    castes: string[];
    motherTongues: string[];
    educations: string[];
    occupations: string[];
    minAnnualIncomeInr: number;
    locations: string[];
    doshamPreference: 'ANY' | 'YES' | 'NO';
  };
  photos: Array<{ url: string; publicId: string; isPrimary: boolean }>;
  termsAccepted: boolean;
}

function calcAge(dobStr?: string): number | null {
  if (!dobStr) return null;
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age -= 1;
  return age >= 0 ? age : null;
}

export function RegistrationWizard() {
  const { t } = useTranslation();
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState<RegistrationStatusData | null>(null);
  const [currentStep, setCurrentStep] = useState<number>(2);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [submittedConfirmation, setSubmittedConfirmation] = useState(false);

  const loadStatus = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.post<{ data: RegistrationStatusData }>('/registration/start');
      setStatus(res.data.data);
      const resumeStep = Math.min(8, Math.max(2, res.data.data.registrationStep || 2));
      setCurrentStep(resumeStep);
      setAcceptTerms(res.data.data.termsAccepted);
      if (res.data.data.registrationCompleted) {
        setSubmittedConfirmation(true);
      }
    } catch {
      setLoadError(t('common.errorDescription'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Step 2 Form
  const step2Form = useForm({
    resolver: zodResolver(step2Schema),
    values: {
      dateOfBirth: status?.personalDetails?.dateOfBirth ?? '',
      heightCm: status?.personalDetails?.heightCm ?? 165,
      weightKg: status?.personalDetails?.weightKg ?? '',
      physicalStatus: status?.personalDetails?.physicalStatus ?? 'NORMAL',
      maritalStatus: status?.personalDetails?.maritalStatus ?? 'NEVER_MARRIED',
      religion: status?.personalDetails?.religion ?? 'Hindu',
      caste: status?.personalDetails?.caste ?? '',
      subCaste: status?.personalDetails?.subCaste ?? '',
      motherTongue: status?.personalDetails?.motherTongue ?? 'Tamil',
      nativePlace: status?.personalDetails?.nativePlace ?? '',
      nativeDistrict: status?.personalDetails?.nativeDistrict ?? '',
      country: status?.personalDetails?.currentLocation?.country ?? 'India',
      state: status?.personalDetails?.currentLocation?.state ?? 'Tamil Nadu',
      district: status?.personalDetails?.currentLocation?.district ?? '',
      city: status?.personalDetails?.currentLocation?.city ?? '',
    },
  });

  const watchedDob = step2Form.watch('dateOfBirth');
  const computedAge = useMemo(() => calcAge(watchedDob), [watchedDob]);

  // Step 3 Form
  const step3Form = useForm({
    resolver: zodResolver(step3Schema),
    values: {
      educationLevel: status?.educationCareer?.educationLevel ?? 'Bachelors',
      education: status?.educationCareer?.education ?? '',
      college: status?.educationCareer?.college ?? '',
      occupation: status?.educationCareer?.occupation ?? '',
      company: status?.educationCareer?.company ?? '',
      annualIncomeInr: status?.educationCareer?.annualIncomeInr ?? 0,
      workLocation: status?.educationCareer?.workLocation ?? '',
    },
  });

  // Step 4 Form
  const step4Form = useForm({
    resolver: zodResolver(step4Schema),
    values: {
      fatherName: status?.familyDetails?.fatherName ?? '',
      fatherOccupation: status?.familyDetails?.fatherOccupation ?? '',
      motherName: status?.familyDetails?.motherName ?? '',
      motherOccupation: status?.familyDetails?.motherOccupation ?? '',
      brothersCount: status?.familyDetails?.brothersCount ?? 0,
      sistersCount: status?.familyDetails?.sistersCount ?? 0,
      familyType: status?.familyDetails?.familyType ?? 'NUCLEAR',
      familyStatus: status?.familyDetails?.familyStatus ?? 'MIDDLE_CLASS',
      nativeDistrict: status?.personalDetails?.nativeDistrict ?? '',
      familyDescription: status?.familyDetails?.familyDescription ?? '',
    },
  });

  // Step 5 Form
  const step5Form = useForm({
    resolver: zodResolver(step5Schema),
    values: {
      rasi: status?.horoscopeDetails?.rasi ?? 'MESHA',
      nakshatra: status?.horoscopeDetails?.nakshatra ?? 'ASHWINI',
      lagnam: status?.horoscopeDetails?.lagnam ?? '',
      dosham: status?.horoscopeDetails?.dosham ?? 'NONE',
      birthDate: status?.horoscopeDetails?.birthDate ?? status?.personalDetails?.dateOfBirth ?? '',
      birthTime: status?.horoscopeDetails?.birthTime ?? '',
      birthPlace: status?.horoscopeDetails?.birthPlace ?? '',
    },
  });

  // Step 6 Form
  const step6Form = useForm({
    resolver: zodResolver(step6Schema),
    values: {
      ageMin: status?.partnerPreferences?.ageRange?.min ?? 22,
      ageMax: status?.partnerPreferences?.ageRange?.max ?? 32,
      heightMin: status?.partnerPreferences?.heightRangeCm?.min ?? 150,
      heightMax: status?.partnerPreferences?.heightRangeCm?.max ?? 185,
      maritalStatus:
        (status?.partnerPreferences?.maritalStatuses?.[0] as
          | 'NEVER_MARRIED'
          | 'DIVORCED'
          | 'WIDOWED'
          | 'AWAITING_DIVORCE') ?? 'NEVER_MARRIED',
      religionsText: (status?.partnerPreferences?.religions ?? ['Hindu']).join(', '),
      castesText: (status?.partnerPreferences?.castes ?? []).join(', '),
      motherTonguesText: (status?.partnerPreferences?.motherTongues ?? ['Tamil']).join(', '),
      educationsText: (status?.partnerPreferences?.educations ?? []).join(', '),
      occupationsText: (status?.partnerPreferences?.occupations ?? []).join(', '),
      minAnnualIncomeInr: status?.partnerPreferences?.minAnnualIncomeInr ?? 0,
      locationsText: (status?.partnerPreferences?.locations ?? ['Tamil Nadu']).join(', '),
      doshamPreference: status?.partnerPreferences?.doshamPreference ?? 'ANY',
    },
  });

  const saveStep = async (step: number, payload: Record<string, unknown>, advance = true) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await api.patch<{ data: RegistrationStatusData }>('/registration/save-progress', {
        step,
        data: payload,
      });
      setStatus(res.data.data);
      setActionSuccess(t('reg.savedSuccess'));
      if (advance) {
        setCurrentStep(step + 1);
      }
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setActionError(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    }
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setActionError(null);
    setActionSuccess(null);

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setActionError(t('reg.errImageType'));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setActionError(t('reg.errFileSize'));
      return;
    }

    const formData = new FormData();
    formData.append('photo', file);
    setUploading(true);
    try {
      const res = await api.post<{ data: RegistrationStatusData }>(
        '/registration/upload-photo',
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      setStatus(res.data.data);
      setActionSuccess(t('reg.photoUploaded'));
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setActionError(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDeletePhoto = async (publicId: string) => {
    setActionError(null);
    try {
      const res = await api.delete<{ data: RegistrationStatusData }>(
        `/registration/photo/${encodeURIComponent(publicId)}`,
      );
      setStatus(res.data.data);
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setActionError(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    }
  };

  const handleMovePhoto = async (index: number, direction: -1 | 1) => {
    if (!status) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= status.photos.length) return;
    const copy = [...status.photos];
    const [item] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, item);

    try {
      const res = await api.patch<{ data: RegistrationStatusData }>(
        '/registration/reorder-photos',
        { publicIds: copy.map((p) => p.publicId) },
      );
      setStatus(res.data.data);
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setActionError(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    }
  };

  const handleHoroscopeDocUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setActionError(null);
    const formData = new FormData();
    formData.append('document', file);
    setUploading(true);
    try {
      const res = await api.post<{ data: RegistrationStatusData }>(
        '/registration/upload-horoscope',
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      setStatus(res.data.data);
      setActionSuccess(t('reg.docUploaded'));
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setActionError(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleFinalSubmit = async () => {
    setActionError(null);
    if (!acceptTerms) {
      setActionError(t('reg.errConsent'));
      return;
    }
    try {
      const res = await api.post<{ data: RegistrationStatusData }>('/registration/submit', {
        acceptTerms: true,
      });
      setStatus(res.data.data);
      setSubmittedConfirmation(true);
      await refreshUser();
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setActionError(axiosErr.response?.data?.message ?? t('common.errorDescription'));
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto py-10 px-4">
        <LoadingSkeleton count={3} />
      </div>
    );
  }

  if (loadError || !status) {
    return (
      <div className="max-w-3xl mx-auto py-10 px-4">
        <ErrorState description={loadError ?? undefined} onRetry={() => void loadStatus()} />
      </div>
    );
  }

  if (submittedConfirmation) {
    return (
      <div className="max-w-2xl mx-auto my-12 px-4">
        <div className="bg-white rounded-2xl border border-[#D4AF37]/40 p-8 text-center space-y-5 shadow-sm">
          <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#6B1D2F]">
            {t('reg.confirmTitle')}
          </h1>
          <p className="text-sm sm:text-base text-[#221F1F]/80">{t('reg.confirmSubtitle')}</p>
          <div className="inline-block px-4 py-2 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/40 text-sm font-semibold text-[#6B1D2F]">
            {t('auth.matrimonyId')}: {status.matrimonyId} • {status.approvalStatus}
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to="/dashboard">
              <Button variant="primary" size="lg">
                {t('auth.continueDashboard')}
              </Button>
            </Link>
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                setSubmittedConfirmation(false);
                setCurrentStep(8);
              }}
            >
              {t('reg.reviewProfile')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const splitCsv = (val: string) =>
    val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  return (
    <div className="max-w-4xl mx-auto py-10 px-4 space-y-6">
      <StepProgress
        currentStep={currentStep}
        maxReachedStep={Math.max(status.registrationStep, currentStep, 8)}
        completion={status.profileCompletion}
        onSelectStep={(s) => {
          setActionError(null);
          setActionSuccess(null);
          setCurrentStep(s);
        }}
      />

      {actionError && (
        <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {actionSuccess}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-6 sm:p-8 shadow-sm">
        {/* Step 1 Summary */}
        {currentStep === 1 && (
          <div className="space-y-4">
            <h2 className="text-xl font-serif font-bold text-[#6B1D2F]">{t('reg.steps.s1')}</h2>
            <div className="grid sm:grid-cols-3 gap-4 text-sm bg-[#FAF6F0] p-4 rounded-xl border border-[#D4AF37]/30">
              <div>
                <span className="text-stone-500 block text-xs">{t('auth.matrimonyId')}</span>
                <span className="font-semibold">{status.matrimonyId}</span>
              </div>
              <div>
                <span className="text-stone-500 block text-xs">{t('auth.fullName')}</span>
                <span className="font-semibold">{status.fullName}</span>
              </div>
              <div>
                <span className="text-stone-500 block text-xs">{t('auth.profileFor')}</span>
                <span className="font-semibold">
                  {status.gender === 'MALE' ? t('auth.groom') : t('auth.bride')}
                </span>
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => setCurrentStep(2)}>{t('reg.next')}</Button>
            </div>
          </div>
        )}

        {/* Step 2: Personal Details */}
        {currentStep === 2 && (
          <form
            onSubmit={step2Form.handleSubmit((vals) =>
              void saveStep(2, {
                ...vals,
                weightKg: vals.weightKg === '' ? undefined : Number(vals.weightKg),
              }),
            )}
            className="space-y-5"
          >
            <h2 className="text-xl font-serif font-bold text-[#6B1D2F]">{t('reg.steps.s2')}</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Input
                  label={t('reg.dob')}
                  type="date"
                  error={step2Form.formState.errors.dateOfBirth?.message}
                  {...step2Form.register('dateOfBirth')}
                />
                {computedAge !== null && (
                  <p className="text-xs text-[#6B1D2F] font-medium mt-1">
                    {t('reg.calculatedAge')}: {computedAge} {t('common.yrs')}
                  </p>
                )}
              </div>
              <Input
                label={t('reg.heightCm')}
                type="number"
                error={step2Form.formState.errors.heightCm?.message}
                {...step2Form.register('heightCm')}
              />
              <Input
                label={t('reg.weightKg')}
                type="number"
                error={step2Form.formState.errors.weightKg?.message}
                {...step2Form.register('weightKg')}
              />
              <Select
                label={t('reg.physicalStatus')}
                options={[
                  { value: 'NORMAL', label: t('reg.normal') },
                  { value: 'DIFFERENTLY_ABLED', label: t('reg.differentlyAbled') },
                ]}
                {...step2Form.register('physicalStatus')}
              />
              <Select
                label={t('reg.maritalStatus')}
                options={[
                  { value: 'NEVER_MARRIED', label: t('reg.neverMarried') },
                  { value: 'DIVORCED', label: t('reg.divorced') },
                  { value: 'WIDOWED', label: t('reg.widowed') },
                  { value: 'AWAITING_DIVORCE', label: t('reg.awaitingDivorce') },
                ]}
                {...step2Form.register('maritalStatus')}
              />
              <Input
                label={t('reg.religion')}
                error={step2Form.formState.errors.religion?.message}
                {...step2Form.register('religion')}
              />
              <Input
                label={t('reg.caste')}
                error={step2Form.formState.errors.caste?.message}
                {...step2Form.register('caste')}
              />
              <Input label={t('reg.subCaste')} {...step2Form.register('subCaste')} />
              <Input
                label={t('reg.motherTongue')}
                error={step2Form.formState.errors.motherTongue?.message}
                {...step2Form.register('motherTongue')}
              />
              <Input
                label={t('reg.nativePlace')}
                error={step2Form.formState.errors.nativePlace?.message}
                {...step2Form.register('nativePlace')}
              />
              <Input
                label={t('reg.nativeDistrict')}
                error={step2Form.formState.errors.nativeDistrict?.message}
                {...step2Form.register('nativeDistrict')}
              />
              <Input
                label={t('reg.country')}
                error={step2Form.formState.errors.country?.message}
                {...step2Form.register('country')}
              />
              <Input
                label={t('reg.state')}
                error={step2Form.formState.errors.state?.message}
                {...step2Form.register('state')}
              />
              <Input label={t('reg.district')} {...step2Form.register('district')} />
              <Input
                label={t('reg.city')}
                error={step2Form.formState.errors.city?.message}
                {...step2Form.register('city')}
              />
            </div>

            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setCurrentStep(1)}>
                {t('reg.previous')}
              </Button>
              <Button type="submit" isLoading={step2Form.formState.isSubmitting}>
                {t('reg.saveNext')}
              </Button>
            </div>
          </form>
        )}

        {/* Step 3: Education & Career */}
        {currentStep === 3 && (
          <form
            onSubmit={step3Form.handleSubmit((vals) => void saveStep(3, vals))}
            className="space-y-5"
          >
            <h2 className="text-xl font-serif font-bold text-[#6B1D2F]">{t('reg.steps.s3')}</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                label={t('reg.educationLevel')}
                error={step3Form.formState.errors.educationLevel?.message}
                {...step3Form.register('educationLevel')}
              />
              <Input
                label={t('reg.qualification')}
                error={step3Form.formState.errors.education?.message}
                {...step3Form.register('education')}
              />
              <Input label={t('reg.college')} {...step3Form.register('college')} />
              <Input
                label={t('reg.occupation')}
                error={step3Form.formState.errors.occupation?.message}
                {...step3Form.register('occupation')}
              />
              <Input label={t('reg.company')} {...step3Form.register('company')} />
              <Input
                label={t('reg.annualIncome')}
                type="number"
                error={step3Form.formState.errors.annualIncomeInr?.message}
                {...step3Form.register('annualIncomeInr')}
              />
              <Input label={t('reg.workLocation')} {...step3Form.register('workLocation')} />
            </div>

            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setCurrentStep(2)}>
                {t('reg.previous')}
              </Button>
              <Button type="submit" isLoading={step3Form.formState.isSubmitting}>
                {t('reg.saveNext')}
              </Button>
            </div>
          </form>
        )}

        {/* Step 4: Family Details */}
        {currentStep === 4 && (
          <form
            onSubmit={step4Form.handleSubmit((vals) => void saveStep(4, vals))}
            className="space-y-5"
          >
            <h2 className="text-xl font-serif font-bold text-[#6B1D2F]">{t('reg.steps.s4')}</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <Input label={t('reg.fatherName')} {...step4Form.register('fatherName')} />
              <Input
                label={t('reg.fatherOccupation')}
                error={step4Form.formState.errors.fatherOccupation?.message}
                {...step4Form.register('fatherOccupation')}
              />
              <Input label={t('reg.motherName')} {...step4Form.register('motherName')} />
              <Input
                label={t('reg.motherOccupation')}
                error={step4Form.formState.errors.motherOccupation?.message}
                {...step4Form.register('motherOccupation')}
              />
              <Input
                label={t('reg.brothersCount')}
                type="number"
                {...step4Form.register('brothersCount')}
              />
              <Input
                label={t('reg.sistersCount')}
                type="number"
                {...step4Form.register('sistersCount')}
              />
              <Select
                label={t('reg.familyType')}
                options={[
                  { value: 'NUCLEAR', label: t('reg.nuclear') },
                  { value: 'JOINT', label: t('reg.joint') },
                ]}
                {...step4Form.register('familyType')}
              />
              <Select
                label={t('reg.familyStatus')}
                options={[
                  { value: 'MIDDLE_CLASS', label: t('reg.middleClass') },
                  { value: 'UPPER_MIDDLE', label: t('reg.upperMiddle') },
                  { value: 'AFFLUENT', label: t('reg.affluent') },
                ]}
                {...step4Form.register('familyStatus')}
              />
              <Input
                label={t('reg.nativeDistrict')}
                {...step4Form.register('nativeDistrict')}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-sm font-medium text-[#221F1F]">
                {t('reg.familyDescription')}
              </label>
              <textarea
                rows={3}
                {...step4Form.register('familyDescription')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 text-sm"
              />
            </div>

            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setCurrentStep(3)}>
                {t('reg.previous')}
              </Button>
              <Button type="submit" isLoading={step4Form.formState.isSubmitting}>
                {t('reg.saveNext')}
              </Button>
            </div>
          </form>
        )}

        {/* Step 5: Horoscope Details */}
        {currentStep === 5 && (
          <form
            onSubmit={step5Form.handleSubmit((vals) => void saveStep(5, vals))}
            className="space-y-5"
          >
            <h2 className="text-xl font-serif font-bold text-[#6B1D2F]">{t('reg.steps.s5')}</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <Select
                label={t('horoscope.rasi')}
                options={TAMIL_RASIS.map((r) => ({
                  value: r,
                  label: t(`horoscope.rasis.${r}`),
                }))}
                {...step5Form.register('rasi')}
              />
              <Select
                label={t('horoscope.nakshatra')}
                options={TAMIL_NAKSHATRAS.map((n) => ({
                  value: n,
                  label: t(`horoscope.nakshatras.${n}`),
                }))}
                {...step5Form.register('nakshatra')}
              />
              <Input label={t('horoscope.lagnam')} {...step5Form.register('lagnam')} />
              <Select
                label={t('horoscope.dosham')}
                options={[
                  { value: 'NONE', label: t('horoscope.doshams.NONE') },
                  { value: 'SEVVAI', label: t('horoscope.doshams.SEVVAI') },
                  { value: 'RAHU_KETU', label: t('horoscope.doshams.RAHU_KETU') },
                  { value: 'KALASARPA', label: t('horoscope.doshams.KALASARPA') },
                  { value: 'OTHER', label: t('horoscope.doshams.OTHER') },
                ]}
                {...step5Form.register('dosham')}
              />
              <Input
                label={t('horoscope.birthDate')}
                type="date"
                error={step5Form.formState.errors.birthDate?.message}
                {...step5Form.register('birthDate')}
              />
              <Input
                label={t('horoscope.birthTime')}
                placeholder="08:30 AM"
                error={step5Form.formState.errors.birthTime?.message}
                {...step5Form.register('birthTime')}
              />
              <Input
                label={t('horoscope.birthPlace')}
                error={step5Form.formState.errors.birthPlace?.message}
                {...step5Form.register('birthPlace')}
              />
            </div>

            <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/30 space-y-2">
              <label className="block text-sm font-medium text-[#221F1F]">
                {t('horoscope.documentUpload')}
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#6B1D2F] text-[#6B1D2F] text-sm font-medium cursor-pointer hover:bg-[#6B1D2F]/5">
                  <FileText className="w-4 h-4" />
                  <span>{uploading ? t('common.loading') : t('horoscope.chooseFile')}</span>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleHoroscopeDocUpload(e)}
                    className="hidden"
                  />
                </label>
                {status.horoscopeDetails?.horoscopeDocumentUrl && (
                  <span className="text-xs text-emerald-700 font-medium">
                    {t('horoscope.documentAttached')}
                  </span>
                )}
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setCurrentStep(4)}>
                {t('reg.previous')}
              </Button>
              <Button type="submit" isLoading={step5Form.formState.isSubmitting}>
                {t('reg.saveNext')}
              </Button>
            </div>
          </form>
        )}

        {/* Step 6: Partner Preferences */}
        {currentStep === 6 && (
          <form
            onSubmit={step6Form.handleSubmit((vals) =>
              void saveStep(6, {
                ageRange: { min: vals.ageMin, max: vals.ageMax },
                heightRangeCm: { min: vals.heightMin, max: vals.heightMax },
                maritalStatuses: [vals.maritalStatus],
                religions: splitCsv(vals.religionsText),
                castes: splitCsv(vals.castesText),
                motherTongues: splitCsv(vals.motherTonguesText),
                educations: splitCsv(vals.educationsText),
                occupations: splitCsv(vals.occupationsText),
                minAnnualIncomeInr: vals.minAnnualIncomeInr,
                locations: splitCsv(vals.locationsText),
                doshamPreference: vals.doshamPreference,
              }),
            )}
            className="space-y-5"
          >
            <h2 className="text-xl font-serif font-bold text-[#6B1D2F]">{t('reg.steps.s6')}</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                label={t('reg.prefAgeMin')}
                type="number"
                error={step6Form.formState.errors.ageMin?.message}
                {...step6Form.register('ageMin')}
              />
              <Input
                label={t('reg.prefAgeMax')}
                type="number"
                error={step6Form.formState.errors.ageMax?.message}
                {...step6Form.register('ageMax')}
              />
              <Input
                label={t('reg.prefHeightMin')}
                type="number"
                error={step6Form.formState.errors.heightMin?.message}
                {...step6Form.register('heightMin')}
              />
              <Input
                label={t('reg.prefHeightMax')}
                type="number"
                error={step6Form.formState.errors.heightMax?.message}
                {...step6Form.register('heightMax')}
              />
              <Select
                label={t('reg.maritalStatus')}
                options={[
                  { value: 'NEVER_MARRIED', label: t('reg.neverMarried') },
                  { value: 'DIVORCED', label: t('reg.divorced') },
                  { value: 'WIDOWED', label: t('reg.widowed') },
                  { value: 'AWAITING_DIVORCE', label: t('reg.awaitingDivorce') },
                ]}
                {...step6Form.register('maritalStatus')}
              />
              <Select
                label={t('reg.prefDosham')}
                options={[
                  { value: 'ANY', label: t('reg.doshamAny') },
                  { value: 'NO', label: t('reg.doshamNo') },
                  { value: 'YES', label: t('reg.doshamYes') },
                ]}
                {...step6Form.register('doshamPreference')}
              />
              <Input label={t('reg.prefReligions')} {...step6Form.register('religionsText')} />
              <Input label={t('reg.prefCastes')} {...step6Form.register('castesText')} />
              <Input
                label={t('reg.prefMotherTongues')}
                {...step6Form.register('motherTonguesText')}
              />
              <Input label={t('reg.prefEducations')} {...step6Form.register('educationsText')} />
              <Input label={t('reg.prefOccupations')} {...step6Form.register('occupationsText')} />
              <Input
                label={t('reg.prefMinIncome')}
                type="number"
                {...step6Form.register('minAnnualIncomeInr')}
              />
              <Input label={t('reg.prefLocations')} {...step6Form.register('locationsText')} />
            </div>

            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setCurrentStep(5)}>
                {t('reg.previous')}
              </Button>
              <Button type="submit" isLoading={step6Form.formState.isSubmitting}>
                {t('reg.saveNext')}
              </Button>
            </div>
          </form>
        )}

        {/* Step 7: Profile Photos */}
        {currentStep === 7 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-serif font-bold text-[#6B1D2F]">{t('reg.steps.s7')}</h2>
              <p className="text-sm text-[#221F1F]/70 mt-1">{t('reg.photoHint')}</p>
            </div>

            <label className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FAF6F0] border-2 border-dashed border-[#6B1D2F]/50 text-[#6B1D2F] text-sm font-medium cursor-pointer hover:bg-[#6B1D2F]/5">
              <ImagePlus className="w-5 h-5" />
              <span>{uploading ? t('common.loading') : t('reg.uploadPhoto')}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handlePhotoUpload(e)}
                className="hidden"
              />
            </label>

            {status.photos.length > 0 && (
              <div className="grid sm:grid-cols-3 gap-4">
                {status.photos.map((photo, idx) => (
                  <div
                    key={photo.publicId}
                    className="rounded-xl border border-[#D4AF37]/40 overflow-hidden bg-[#FAF6F0]"
                  >
                    <img
                      src={photo.url}
                      alt={`Profile ${idx + 1}`}
                      className="w-full h-44 object-cover"
                    />
                    <div className="p-3 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#6B1D2F]">
                        {photo.isPrimary ? t('reg.primaryPhoto') : `#${idx + 1}`}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleMovePhoto(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move up"
                          className="p-1.5 rounded hover:bg-stone-200 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMovePhoto(idx, 1)}
                          disabled={idx === status.photos.length - 1}
                          aria-label="Move down"
                          className="p-1.5 rounded hover:bg-stone-200 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeletePhoto(photo.publicId)}
                          aria-label="Delete photo"
                          className="p-1.5 rounded text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setCurrentStep(6)}>
                {t('reg.previous')}
              </Button>
              <Button onClick={() => setCurrentStep(8)}>{t('reg.next')}</Button>
            </div>
          </div>
        )}

        {/* Step 8: Review & Submit */}
        {currentStep === 8 && (
          <div className="space-y-6">
            <h2 className="text-xl font-serif font-bold text-[#6B1D2F]">{t('reg.steps.s8')}</h2>

            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/30 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-[#6B1D2F]">{t('reg.steps.s2')}</h3>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="text-xs underline text-[#6B1D2F] cursor-pointer"
                  >
                    {t('reg.edit')}
                  </button>
                </div>
                <p>
                  {status.personalDetails?.age ?? '-'} {t('common.yrs')} •{' '}
                  {status.personalDetails?.heightCm ?? '-'} cm
                </p>
                <p>
                  {status.personalDetails?.religion ?? '-'} / {status.personalDetails?.caste ?? '-'}
                </p>
                <p>
                  {status.personalDetails?.currentLocation?.city ?? '-'},{' '}
                  {status.personalDetails?.currentLocation?.state ?? '-'}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/30 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-[#6B1D2F]">{t('reg.steps.s3')}</h3>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="text-xs underline text-[#6B1D2F] cursor-pointer"
                  >
                    {t('reg.edit')}
                  </button>
                </div>
                <p>{status.educationCareer?.education ?? '-'}</p>
                <p>{status.educationCareer?.occupation ?? '-'}</p>
                <p>{status.educationCareer?.company ?? '-'}</p>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/30 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-[#6B1D2F]">{t('reg.steps.s4')}</h3>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(4)}
                    className="text-xs underline text-[#6B1D2F] cursor-pointer"
                  >
                    {t('reg.edit')}
                  </button>
                </div>
                <p>{status.familyDetails?.fatherOccupation ?? '-'}</p>
                <p>{status.familyDetails?.motherOccupation ?? '-'}</p>
                <p>{status.familyDetails?.familyType ?? '-'}</p>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#D4AF37]/30 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-[#6B1D2F]">{t('reg.steps.s5')}</h3>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(5)}
                    className="text-xs underline text-[#6B1D2F] cursor-pointer"
                  >
                    {t('reg.edit')}
                  </button>
                </div>
                <p>
                  {status.horoscopeDetails?.rasi
                    ? t(`horoscope.rasis.${status.horoscopeDetails.rasi}`)
                    : '-'}
                </p>
                <p>
                  {status.horoscopeDetails?.nakshatra
                    ? t(`horoscope.nakshatras.${status.horoscopeDetails.nakshatra}`)
                    : '-'}
                </p>
                <p>{status.horoscopeDetails?.birthPlace ?? '-'}</p>
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-sm text-[#221F1F] cursor-pointer">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="mt-1 accent-[#6B1D2F]"
              />
              <span>{t('reg.consentText')}</span>
            </label>

            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setCurrentStep(7)}>
                {t('reg.previous')}
              </Button>
              <Button variant="primary" size="lg" onClick={() => void handleFinalSubmit()}>
                {t('reg.submitProfile')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
