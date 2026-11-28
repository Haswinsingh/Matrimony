import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { httpsCallable } from 'firebase/functions';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  ImagePlus,
  Lock,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type {
  HoroscopeDetailsDocument,
  HoroscopeHouse,
  PartnerPreferencesDocument,
  PaymentReceiptData,
  ProfilePrivateDocument,
  ProfileStatus,
  PublicProfileDocument,
} from '@shared/types/domain';
import { openRazorpayCheckout } from '@/lib/razorpayCheckout';
import { useI18n } from '@/i18n/I18nContext';
import { useAuth } from '@/context/AuthContext';
import { functions } from '@/lib/firebase';
import {
  deleteOwnedMemberFile,
  isDuplicateFileSignature,
  uploadMemberFile,
  validateUploadFile,
  type UploadKind,
} from '@/lib/storageUpload';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import {
  EDUCATION_LEVELS,
  HEIGHT_OPTIONS,
  MARITAL_STATUSES,
  TAMIL_DISTRICTS,
  TAMIL_NAKSHATRAS,
  TAMIL_RASIS,
} from '@/lib/constants';
import {
  calculateAgeFromDob,
  step1PersonalSchema,
  step2CareerSchema,
  step3FamilySchema,
  step4HoroscopeSchema,
  step6PreferencesSchema,
  type Step1Values,
  type Step2Values,
  type Step3Values,
  type Step4Values,
  type Step6Values,
} from './registrationSchemas';
import {
  SouthIndianChart,
  createEmptyHoroscopeHouses,
} from '@/components/horoscope/SouthIndianChart';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { FormInput, FormSelect, FormTextarea } from '@/components/ui/Input';
import { ErrorState, LoadingState, SampleDataBanner } from '@/components/ui/StateBlocks';

interface PhotoPreviewItem {
  id: string;
  name: string;
  size?: number;
  previewUrl: string;
  storageUrl?: string;
  storagePath?: string;
}

interface DraftResponse {
  exists: boolean;
  profile: PublicProfileDocument | null;
  profilePrivate: ProfilePrivateDocument | null;
  partnerPreferences: (PartnerPreferencesDocument & { preferredEducationText?: string }) | null;
  horoscopeDetails: HoroscopeDetailsDocument | null;
}

const DRAFT_STORAGE_KEY = 'tm_registration_draft_preview';

export const RegistrationWizardPage: React.FC = () => {
  const { lang, t } = useI18n();
  const { user, role, isFirebaseConfigured } = useAuth();
  const [searchParams] = useSearchParams();
  const initialRole =
    role === 'GROOM'
      ? 'GROOM'
      : role === 'BRIDE'
        ? 'BRIDE'
        : searchParams.get('role') === 'GROOM'
          ? 'GROOM'
          : 'BRIDE';

  const savedLocalDraft = useMemo(() => {
    if (isFirebaseConfigured) return null;
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, [isFirebaseConfigured]);

  const [step, setStep] = useState<number>(savedLocalDraft?.step ?? 1);
  const [loadingDraft, setLoadingDraft] = useState<boolean>(Boolean(isFirebaseConfigured && user));
  const [savingDraft, setSavingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [draftSavedToast, setDraftSavedToast] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const [profileStatus, setProfileStatus] = useState<ProfileStatus>('DRAFT');
  const [matrimonyId, setMatrimonyId] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<'UNPAID' | 'PAID'>('UNPAID');

  const [step1Data, setStep1Data] = useState<Step1Values>(
    savedLocalDraft?.step1 ?? {
      memberRole: initialRole,
      fullName: '',
      gender: initialRole === 'BRIDE' ? 'FEMALE' : 'MALE',
      dob: '1999-05-15',
      heightCm: 165,
      religion: 'Hindu',
      community: 'Tamil',
      caste: '',
      maritalStatus: 'NEVER_MARRIED',
      nativePlace: '',
      nativeDistrict: 'Chennai',
      currentLocation: '',
      mobileNumber: '',
      email: user?.email ?? '',
    }
  );
  const [step2Data, setStep2Data] = useState<Step2Values>(
    savedLocalDraft?.step2 ?? {
      qualification: '',
      educationLevel: 'BACHELORS',
      institution: '',
      occupation: '',
      company: '',
      monthlySalaryInr: 50000,
      annualSalaryInr: 600000,
      workLocation: '',
    }
  );
  const [step3Data, setStep3Data] = useState<Step3Values>(
    savedLocalDraft?.step3 ?? {
      fatherName: '',
      fatherOccupation: '',
      motherName: '',
      motherOccupation: '',
      brothersCount: 0,
      brothersMarried: 0,
      sistersCount: 0,
      sistersMarried: 0,
      familyBackground: 'Traditional Tamil Nuclear Family',
      familyAddress: '',
      familyIncomeInr: 0,
    }
  );
  const [step4Data, setStep4Data] = useState<Step4Values>(
    savedLocalDraft?.step4 ?? {
      rasi: 'Mesham',
      nakshatra: 'Ashwini',
      lagnam: 'Mesham',
      gothram: '',
      birthDate: '1999-05-15',
      birthTime: '06:30',
      birthPlace: '',
    }
  );
  const [rasiChart, setRasiChart] = useState<HoroscopeHouse[]>(
    savedLocalDraft?.rasiChart ?? createEmptyHoroscopeHouses()
  );
  const [navamsamChart, setNavamsamChart] = useState<HoroscopeHouse[]>(
    savedLocalDraft?.navamsamChart ?? createEmptyHoroscopeHouses()
  );
  const [horoscopeDocName, setHoroscopeDocName] = useState<string | null>(null);
  const [horoscopeDocPath, setHoroscopeDocPath] = useState<string | null>(null);
  const [horoscopeUploadProgress, setHoroscopeUploadProgress] = useState<number | null>(null);
  const [horoscopeDocError, setHoroscopeDocError] = useState<string | null>(null);
  const [failedHoroscopeFile, setFailedHoroscopeFile] = useState<File | null>(null);

  const [mainPhoto, setMainPhoto] = useState<PhotoPreviewItem | null>(null);
  const [additionalPhotos, setAdditionalPhotos] = useState<PhotoPreviewItem[]>([]);
  const [photoUploadProgress, setPhotoUploadProgress] = useState<number | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [failedPhotoTask, setFailedPhotoTask] = useState<{ file: File; kind: UploadKind } | null>(
    null
  );
  const uploadAbortRef = useRef<AbortController | null>(null);
  const [paymentPhase, setPaymentPhase] = useState<
    'IDLE' | 'CREATING_ORDER' | 'AWAITING_CHECKOUT' | 'VERIFYING_SERVER' | 'SUCCESS' | 'FAILED'
  >('IDLE');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [paymentReceipt, setPaymentReceipt] = useState<PaymentReceiptData | null>(null);

  const [step6Data, setStep6Data] = useState<Step6Values>(
    savedLocalDraft?.step6 ?? {
      ageMin: 22,
      ageMax: 30,
      heightMinCm: 155,
      heightMaxCm: 183,
      preferredEducation: 'Graduate / Postgraduate',
      preferredOccupation: 'Any respectable profession',
      minAnnualSalaryInr: 500000,
      preferredLocation: 'Tamil Nadu / Bengaluru / Chennai',
      preferredRasi: 'Any Compatible Rasi',
      preferredNakshatra: 'Any Compatible Nakshatra',
      familyPreferences: 'Well-cultured family valuing Tamil traditions',
    }
  );

  const form1 = useForm<Step1Values>({
    resolver: zodResolver(step1PersonalSchema),
    defaultValues: step1Data,
  });
  const form2 = useForm<Step2Values>({
    resolver: zodResolver(step2CareerSchema),
    defaultValues: step2Data,
  });
  const form3 = useForm<Step3Values>({
    resolver: zodResolver(step3FamilySchema),
    defaultValues: step3Data,
  });
  const form4 = useForm<Step4Values>({
    resolver: zodResolver(step4HoroscopeSchema),
    defaultValues: step4Data,
  });
  const form6 = useForm<Step6Values>({
    resolver: zodResolver(step6PreferencesSchema),
    defaultValues: step6Data,
  });

  // Load saved Firestore draft when authenticated
  useEffect(() => {
    if (!isFirebaseConfigured || !user || !functions) {
      setLoadingDraft(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const getDraftFn = httpsCallable<unknown, DraftResponse>(functions, 'getRegistrationDraft');
        const res = await getDraftFn({});
        if (cancelled) return;

        if (res.data.exists && res.data.profile) {
          const p = res.data.profile;
          const priv = res.data.profilePrivate;
          const pref = res.data.partnerPreferences;
          const horo = res.data.horoscopeDetails;

          setProfileStatus(p.status);
          setMatrimonyId(p.matrimonyId);
          setPaymentStatus(p.paymentStatus);
          setStep(Math.min(8, Math.max(1, p.registrationStep || 1)));

          const next1: Step1Values = {
            memberRole: p.role,
            fullName: p.fullName || '',
            gender: p.gender,
            dob: priv?.exactDob || '1999-05-15',
            heightCm: p.heightCm || 165,
            religion: p.religion || 'Hindu',
            community: p.community || 'Tamil',
            caste: p.caste || '',
            maritalStatus: p.maritalStatus || 'NEVER_MARRIED',
            nativePlace: p.nativePlace || '',
            nativeDistrict: p.nativeDistrict || 'Chennai',
            currentLocation: p.currentLocation || '',
            mobileNumber: priv?.mobileNumber || '',
            email: priv?.email || user.email || '',
          };
          setStep1Data(next1);
          form1.reset(next1);

          const next2: Step2Values = {
            qualification: p.qualification || '',
            educationLevel: p.educationLevel || 'BACHELORS',
            institution: p.institution || '',
            occupation: p.occupation || '',
            company: p.company || '',
            monthlySalaryInr: p.monthlySalaryInr || 0,
            annualSalaryInr: p.annualSalaryInr || 0,
            workLocation: p.workLocation || '',
          };
          setStep2Data(next2);
          form2.reset(next2);

          const next3: Step3Values = {
            fatherName: priv?.fatherName || '',
            fatherOccupation: p.fatherOccupation || '',
            motherName: priv?.motherName || '',
            motherOccupation: p.motherOccupation || '',
            brothersCount: p.brothersCount || 0,
            brothersMarried: p.brothersMarried || 0,
            sistersCount: p.sistersCount || 0,
            sistersMarried: p.sistersMarried || 0,
            familyBackground: p.familyBackground || '',
            familyAddress: priv?.familyAddress || '',
            familyIncomeInr: priv?.familyIncomeInr ?? 0,
          };
          setStep3Data(next3);
          form3.reset(next3);

          if (horo) {
            const next4: Step4Values = {
              rasi: horo.rasi || 'Mesham',
              nakshatra: horo.nakshatra || 'Ashwini',
              lagnam: horo.lagnam || 'Mesham',
              gothram: horo.gothram || '',
              birthDate: horo.birthDate || '1999-05-15',
              birthTime: horo.birthTime || '06:30',
              birthPlace: horo.birthPlace || '',
            };
            setStep4Data(next4);
            form4.reset(next4);
            if (horo.rasiChart?.length === 12) setRasiChart(horo.rasiChart);
            if (horo.navamsamChart?.length === 12) setNavamsamChart(horo.navamsamChart);
            if (horo.horoscopeDocPath) {
              setHoroscopeDocPath(horo.horoscopeDocPath);
              setHoroscopeDocName('Uploaded Jathagam');
            }
          }

          if (p.mainPhotoUrl) {
            setMainPhoto({
              id: 'existing-main',
              name: 'Main Profile Photo',
              previewUrl: p.mainPhotoUrl,
              storageUrl: p.mainPhotoUrl,
            });
          }
          if (p.additionalPhotoUrls?.length) {
            setAdditionalPhotos(
              p.additionalPhotoUrls.map((url, idx) => ({
                id: `existing-${idx}`,
                name: `Photo ${idx + 1}`,
                previewUrl: url,
                storageUrl: url,
              }))
            );
          }

          if (pref) {
            const next6: Step6Values = {
              ageMin: pref.ageMin || 22,
              ageMax: pref.ageMax || 30,
              heightMinCm: pref.heightMinCm || 155,
              heightMaxCm: pref.heightMaxCm || 183,
              preferredEducation: pref.preferredEducationText || 'Graduate / Postgraduate',
              preferredOccupation: pref.preferredOccupations?.[0] || 'Any',
              minAnnualSalaryInr: pref.minAnnualSalaryInr || 0,
              preferredLocation: pref.preferredLocations?.[0] || 'Tamil Nadu',
              preferredRasi: pref.preferredRasis?.[0] || '',
              preferredNakshatra: pref.preferredNakshatras?.[0] || '',
              familyPreferences: pref.familyPreferences || '',
            };
            setStep6Data(next6);
            form6.reset(next6);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setServerError(mapFirebaseAuthError(err));
        }
      } finally {
        if (!cancelled) setLoadingDraft(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isFirebaseConfigured, user, form1, form2, form3, form4, form6]);

  const buildDraftPayload = useCallback(
    (targetStep: number) => ({
      registrationStep: targetStep,
      step1: form1.getValues(),
      step2: form2.getValues(),
      step3: form3.getValues(),
      step4: {
        ...form4.getValues(),
        rasiChart,
        navamsamChart,
        horoscopeDocPath,
      },
      step5: {
        mainPhotoUrl: mainPhoto?.storageUrl ?? null,
        mainPhotoPath: mainPhoto?.storagePath ?? null,
        additionalPhotoUrls: additionalPhotos
          .map((p) => p.storageUrl)
          .filter((u): u is string => Boolean(u)),
        additionalPhotoPaths: additionalPhotos
          .map((p) => p.storagePath)
          .filter((p): p is string => Boolean(p)),
      },
      step6: form6.getValues(),
    }),
    [
      form1,
      form2,
      form3,
      form4,
      form6,
      rasiChart,
      navamsamChart,
      horoscopeDocPath,
      mainPhoto,
      additionalPhotos,
    ]
  );

  const persistDraft = useCallback(
    async (targetStep: number, silent = false) => {
      if (!isFirebaseConfigured || !user || !functions) {
        const localPayload = {
          step: targetStep,
          step1: form1.getValues(),
          step2: form2.getValues(),
          step3: form3.getValues(),
          step4: form4.getValues(),
          rasiChart,
          navamsamChart,
          step6: form6.getValues(),
        };
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(localPayload));
        if (!silent) {
          setDraftSavedToast(t.common.savedDraftNote);
          window.setTimeout(() => setDraftSavedToast(null), 3500);
        }
        return;
      }

      if (!['DRAFT', 'REJECTED'].includes(profileStatus)) return;
      setSavingDraft(true);
      setServerError(null);
      try {
        const saveFn = httpsCallable(functions, 'saveRegistrationDraft');
        await saveFn(buildDraftPayload(targetStep));
        if (!silent) {
          setDraftSavedToast('Draft saved securely to Cloud Firestore.');
          window.setTimeout(() => setDraftSavedToast(null), 3500);
        }
      } catch (err) {
        if (!silent) setServerError(mapFirebaseAuthError(err));
      } finally {
        setSavingDraft(false);
      }
    },
    [
      isFirebaseConfigured,
      user,
      profileStatus,
      buildDraftPayload,
      form1,
      form2,
      form3,
      form4,
      form6,
      rasiChart,
      navamsamChart,
      t.common.savedDraftNote,
    ]
  );

  // Debounced autosave when advancing steps or editing horoscope charts
  const autosaveTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isFirebaseConfigured || !user || loadingDraft) return;
    if (!['DRAFT', 'REJECTED'].includes(profileStatus)) return;

    if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = window.setTimeout(() => {
      void persistDraft(step, true);
    }, 1500);

    return () => {
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    };
  }, [step, rasiChart, navamsamChart, isFirebaseConfigured, user, loadingDraft, profileStatus, persistDraft]);

  const executePhotoUpload = async (file: File, kind: 'MAIN_PHOTO' | 'ADDITIONAL_PHOTO') => {
    setPhotoError(null);
    setFailedPhotoTask(null);

    const validationErr = validateUploadFile(file, kind);
    if (validationErr) {
      setPhotoError(validationErr);
      return;
    }

    if (
      kind === 'ADDITIONAL_PHOTO' &&
      isDuplicateFileSignature(file, additionalPhotos)
    ) {
      setPhotoError(`"${file.name}" is already attached.`);
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    if (isFirebaseConfigured && user) {
      const controller = new AbortController();
      uploadAbortRef.current = controller;
      try {
        setPhotoUploadProgress(0);
        const uploaded = await uploadMemberFile(user.uid, file, kind, {
          onProgress: setPhotoUploadProgress,
          signal: controller.signal,
        });
        const item: PhotoPreviewItem = {
          id: uploaded.storagePath,
          name: uploaded.fileName,
          size: uploaded.fileSize,
          previewUrl: uploaded.downloadUrl ?? previewUrl,
          storageUrl: uploaded.downloadUrl ?? undefined,
          storagePath: uploaded.storagePath,
        };
        if (kind === 'MAIN_PHOTO') {
          setMainPhoto(item);
        } else {
          setAdditionalPhotos((prev) => [...prev, item].slice(0, 4));
        }
      } catch (err) {
        setFailedPhotoTask({ file, kind });
        setPhotoError(err instanceof Error ? err.message : 'Failed to upload photo.');
      } finally {
        setPhotoUploadProgress(null);
        uploadAbortRef.current = null;
      }
    } else {
      const item: PhotoPreviewItem = {
        id: `${file.name}-${Date.now()}`,
        name: file.name,
        size: file.size,
        previewUrl,
      };
      if (kind === 'MAIN_PHOTO') {
        setMainPhoto(item);
      } else {
        setAdditionalPhotos((prev) => [...prev, item].slice(0, 4));
      }
    }
  };

  const handleMainPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await executePhotoUpload(file, 'MAIN_PHOTO');
  };

  const handleAdditionalPhotosChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 4 - additionalPhotos.length);
    e.target.value = '';
    for (const file of files) {
      await executePhotoUpload(file, 'ADDITIONAL_PHOTO');
    }
  };

  const removePhotoSafely = async (item: PhotoPreviewItem, isMain: boolean) => {
    setPhotoError(null);
    try {
      if (isFirebaseConfigured && user && item.storagePath) {
        await deleteOwnedMemberFile(user.uid, item.storagePath);
      }
      if (isMain) {
        setMainPhoto(null);
      } else {
        setAdditionalPhotos((prev) => prev.filter((p) => p.id !== item.id));
      }
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to remove file safely.');
    }
  };

  const executeHoroscopeUpload = async (file: File) => {
    setHoroscopeDocError(null);
    setFailedHoroscopeFile(null);
    const validationErr = validateUploadFile(file, 'HOROSCOPE_DOC');
    if (validationErr) {
      setHoroscopeDocError(validationErr);
      return;
    }

    if (isFirebaseConfigured && user) {
      const controller = new AbortController();
      uploadAbortRef.current = controller;
      try {
        setHoroscopeUploadProgress(0);
        const uploaded = await uploadMemberFile(user.uid, file, 'HOROSCOPE_DOC', {
          onProgress: setHoroscopeUploadProgress,
          signal: controller.signal,
        });
        setHoroscopeDocPath(uploaded.storagePath);
        setHoroscopeDocName(uploaded.fileName);
      } catch (err) {
        setFailedHoroscopeFile(file);
        setHoroscopeDocError(err instanceof Error ? err.message : 'Failed to upload Jathagam file.');
      } finally {
        setHoroscopeUploadProgress(null);
        uploadAbortRef.current = null;
      }
    } else {
      setHoroscopeDocName(file.name);
    }
  };

  const handleHoroscopeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await executeHoroscopeUpload(file);
  };

  const removeHoroscopeSafely = async () => {
    setHoroscopeDocError(null);
    try {
      if (isFirebaseConfigured && user && horoscopeDocPath) {
        await deleteOwnedMemberFile(user.uid, horoscopeDocPath);
      }
      setHoroscopeDocPath(null);
      setHoroscopeDocName(null);
    } catch (err) {
      setHoroscopeDocError(err instanceof Error ? err.message : 'Unable to delete horoscope file.');
    }
  };

  const handleStepNext = async () => {
    setServerError(null);
    if (step === 1) {
      const ok = await form1.trigger();
      if (!ok) return;
      setStep1Data(form1.getValues());
    } else if (step === 2) {
      const ok = await form2.trigger();
      if (!ok) return;
      setStep2Data(form2.getValues());
    } else if (step === 3) {
      const ok = await form3.trigger();
      if (!ok) return;
      setStep3Data(form3.getValues());
    } else if (step === 4) {
      const ok = await form4.trigger();
      if (!ok) return;
      setStep4Data(form4.getValues());
    } else if (step === 5) {
      if (!mainPhoto) {
        setPhotoError('Please upload a main profile photo to continue.');
        return;
      }
    } else if (step === 6) {
      const ok = await form6.trigger();
      if (!ok) return;
      setStep6Data(form6.getValues());
    }
    const nextStep = Math.min(8, step + 1);
    setStep(nextStep);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRealSubmit = async () => {
    if (!isFirebaseConfigured || !user || !functions) {
      setServerError('Connect Firebase configuration and sign in before submitting to Firestore.');
      return;
    }
    setServerError(null);
    setSubmitting(true);
    try {
      const submitFn = httpsCallable<
        unknown,
        { ok: boolean; status: ProfileStatus; matrimonyId: string | null }
      >(functions, 'submitRegistration');
      const payload = buildDraftPayload(8);
      const res = await submitFn({
        step1: payload.step1,
        step2: payload.step2,
        step3: payload.step3,
        step4: payload.step4,
        step5: {
          mainPhotoUrl: payload.step5.mainPhotoUrl,
          mainPhotoPath: payload.step5.mainPhotoPath ?? undefined,
          additionalPhotoUrls: payload.step5.additionalPhotoUrls,
          additionalPhotoPaths: payload.step5.additionalPhotoPaths,
        },
        step6: payload.step6,
      });
      setProfileStatus(res.data.status);
      setMatrimonyId(res.data.matrimonyId);
      setDraftSavedToast(
        res.data.status === 'PENDING_APPROVAL'
          ? 'Profile resubmitted for administrator approval.'
          : 'Registration validated and saved! Proceed to ₹100 Razorpay payment verification (Stage 5).'
      );
    } catch (err) {
      setServerError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayWithRazorpay = async () => {
    if (!isFirebaseConfigured || !user || !functions) {
      setPaymentError('Connect Firebase configuration and sign in to process ₹100 Razorpay payment.');
      setPaymentPhase('FAILED');
      return;
    }
    setPaymentError(null);
    setServerError(null);

    try {
      // Ensure registration is validated and in PENDING_PAYMENT first
      if (profileStatus === 'DRAFT' || profileStatus === 'REJECTED') {
        setPaymentPhase('CREATING_ORDER');
        const submitFn = httpsCallable<
          unknown,
          { ok: boolean; status: ProfileStatus; matrimonyId: string | null }
        >(functions, 'submitRegistration');
        const payload = buildDraftPayload(7);
        const subRes = await submitFn({
          step1: payload.step1,
          step2: payload.step2,
          step3: payload.step3,
          step4: payload.step4,
          step5: {
            mainPhotoUrl: payload.step5.mainPhotoUrl,
            mainPhotoPath: payload.step5.mainPhotoPath ?? undefined,
            additionalPhotoUrls: payload.step5.additionalPhotoUrls,
            additionalPhotoPaths: payload.step5.additionalPhotoPaths,
          },
          step6: payload.step6,
        });
        setProfileStatus(subRes.data.status);
      }

      setPaymentPhase('CREATING_ORDER');
      const createOrderFn = httpsCallable<
        unknown,
        {
          orderId: string;
          amountPaise: number;
          amountInr: number;
          currency: 'INR';
          keyId: string;
          memberName: string;
          memberEmail: string;
          memberPhone: string;
        }
      >(functions, 'createPaymentOrder');
      const orderRes = await createOrderFn({});
      setActiveOrderId(orderRes.data.orderId);

      setPaymentPhase('AWAITING_CHECKOUT');
      const checkoutResp = await openRazorpayCheckout({
        keyId: orderRes.data.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID || '',
        orderId: orderRes.data.orderId,
        amountPaise: orderRes.data.amountPaise,
        currency: orderRes.data.currency,
        memberName: orderRes.data.memberName,
        memberEmail: orderRes.data.memberEmail,
        memberPhone: orderRes.data.memberPhone,
      });

      // Never trust client checkout callback alone — verify signature & capture on server
      setPaymentPhase('VERIFYING_SERVER');
      const verifyFn = httpsCallable<
        unknown,
        {
          ok: boolean;
          status: 'SUCCESS';
          matrimonyId: string;
          receiptNumber: string;
          receiptData: PaymentReceiptData;
          profileStatus: ProfileStatus;
        }
      >(functions, 'verifyPayment');

      const verified = await verifyFn({
        razorpayOrderId: checkoutResp.razorpayOrderId,
        razorpayPaymentId: checkoutResp.razorpayPaymentId,
        razorpaySignature: checkoutResp.razorpaySignature,
      });

      setPaymentStatus('PAID');
      setProfileStatus(verified.data.profileStatus);
      setMatrimonyId(verified.data.matrimonyId);
      setPaymentReceipt(verified.data.receiptData);
      setPaymentPhase('SUCCESS');
    } catch (err) {
      setPaymentPhase('FAILED');
      setPaymentError(err instanceof Error ? err.message : mapFirebaseAuthError(err));
    }
  };

  const handleReconcileOrder = async () => {
    if (!functions || !activeOrderId) return;
    setPaymentError(null);
    setPaymentPhase('VERIFYING_SERVER');
    try {
      const reconcileFn = httpsCallable<
        unknown,
        { ok: boolean; status: string; matrimonyId: string | null }
      >(functions, 'reconcilePaymentStatus');
      const res = await reconcileFn({ razorpayOrderId: activeOrderId });
      if (res.data.status === 'SUCCESS') {
        setPaymentStatus('PAID');
        setProfileStatus('PENDING_APPROVAL');
        setMatrimonyId(res.data.matrimonyId);
        setPaymentPhase('SUCCESS');
      } else {
        setPaymentPhase('FAILED');
        setPaymentError(`Current gateway order status: ${res.data.status}. You may retry payment.`);
      }
    } catch (err) {
      setPaymentPhase('FAILED');
      setPaymentError(mapFirebaseAuthError(err));
    }
  };

  const handleDownloadReceipt = async () => {
    if (!functions || !activeOrderId) return;
    try {
      const receiptFn = httpsCallable<unknown, { receiptHtml: string; receipt: PaymentReceiptData }>(
        functions,
        'generatePaymentReceipt'
      );
      const res = await receiptFn({ razorpayOrderId: activeOrderId });
      const blob = new Blob([res.data.receiptHtml], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${res.data.receipt.receiptNumber}.html`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setPaymentError(mapFirebaseAuthError(err));
    }
  };

  const handleDeleteDraft = async () => {
    if (!isFirebaseConfigured || !user || !functions) {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      setDraftSavedToast('Local preview draft cleared.');
      return;
    }
    try {
      const delFn = httpsCallable(functions, 'deleteRegistrationDraft');
      await delFn({});
      setStep(1);
      setDraftSavedToast('Draft deleted from Cloud Firestore.');
    } catch (err) {
      setServerError(mapFirebaseAuthError(err));
    }
  };

  const watchedDob = form1.watch('dob');
  const computedAge = calculateAgeFromDob(watchedDob);

  if (loadingDraft) {
    return <LoadingState label="Restoring your registration draft..." />;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="maroon">
              {t.registration.stepOf.replace('{current}', String(step)).replace('{total}', '8')}
            </Badge>
            <Badge variant={profileStatus === 'APPROVED' ? 'green' : 'amber'}>
              Status: {profileStatus}
            </Badge>
            {matrimonyId && <Badge variant="gold">ID: {matrimonyId}</Badge>}
          </div>
          <h1 className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-maroon-700 dark:text-gold-300">
            {t.registration.title}
          </h1>
          <p className="text-sm text-charcoal-muted dark:text-stone-400">
            {t.registration.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {profileStatus === 'DRAFT' && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDeleteDraft}
              leftIcon={<Trash2 className="h-4 w-4" />}
            >
              Discard Draft
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            loading={savingDraft}
            onClick={() => void persistDraft(step)}
            leftIcon={<Save className="h-4 w-4" />}
          >
            {t.common.saveAndContinueLater}
          </Button>
        </div>
      </div>

      {isFirebaseConfigured && !user && (
        <Card className="p-4 border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span>Sign in or create your Bride/Groom account first to save your registration securely to Cloud Firestore.</span>
          <Link to="/login">
            <Button size="sm">Sign In / Create Account</Button>
          </Link>
        </Card>
      )}

      {draftSavedToast && <SampleDataBanner message={draftSavedToast} />}
      {serverError && <ErrorState message={serverError} />}

      {/* 8-Step Progress Indicator */}
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
        {t.registration.steps.map((label, idx) => {
          const stepNum = idx + 1;
          const active = stepNum === step;
          const completed = stepNum < step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => stepNum <= step && setStep(stepNum)}
              disabled={stepNum > step}
              className={`rounded-xl border p-2 text-left transition ${
                active
                  ? 'border-maroon-700 bg-maroon-700 text-white shadow-sm'
                  : completed
                    ? 'border-gold-400 bg-gold-50 text-maroon-800 dark:bg-stone-800 dark:text-gold-300'
                    : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-charcoal-light opacity-70'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span>{stepNum}</span>
                {completed && <Check className="h-3.5 w-3.5 text-emerald-600" />}
              </div>
              <p className="mt-0.5 text-[10px] leading-tight line-clamp-2">{label}</p>
            </button>
          );
        })}
      </div>

      <Card goldAccent className="p-6 sm:p-8 space-y-6">
        {/* STEP 1 */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-3">
              <h2 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300">
                1. {t.registration.steps[0]}
              </h2>
              <span className="inline-flex items-center gap-1 text-xs text-charcoal-light">
                <ShieldAlert className="h-3.5 w-3.5 text-maroon-700 dark:text-gold-400" />
                {t.auth.roleCannotBeAdminNote}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormSelect
                label="Registering As (Role)"
                required
                disabled={Boolean(role === 'BRIDE' || role === 'GROOM')}
                error={form1.formState.errors.memberRole?.message}
                {...form1.register('memberRole')}
                onChange={(e) => {
                  const val = e.target.value as 'BRIDE' | 'GROOM';
                  form1.setValue('memberRole', val);
                  form1.setValue('gender', val === 'BRIDE' ? 'FEMALE' : 'MALE');
                }}
              >
                <option value="BRIDE">Bride (மணமகள்)</option>
                <option value="GROOM">Groom (மணமகன்)</option>
              </FormSelect>

              <FormSelect
                label="Gender"
                required
                error={form1.formState.errors.gender?.message}
                {...form1.register('gender')}
              >
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
              </FormSelect>

              <FormInput label="Full Name" required error={form1.formState.errors.fullName?.message} {...form1.register('fullName')} />

              <div className="grid grid-cols-3 gap-2 items-end">
                <div className="col-span-2">
                  <FormInput label="Date of Birth" type="date" required error={form1.formState.errors.dob?.message} {...form1.register('dob')} />
                </div>
                <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-warm-cream/70 dark:bg-stone-800 px-3 py-2.5 text-center">
                  <span className="block text-[10px] text-charcoal-light">Age</span>
                  <span className="font-bold text-sm text-maroon-700 dark:text-gold-300">
                    {computedAge > 0 ? `${computedAge} yrs` : '—'}
                  </span>
                </div>
              </div>

              <FormSelect label="Height" required error={form1.formState.errors.heightCm?.message} {...form1.register('heightCm')}>
                {HEIGHT_OPTIONS.map((h) => (
                  <option key={h.cm} value={h.cm}>{h.label}</option>
                ))}
              </FormSelect>

              <FormSelect label="Marital Status" required error={form1.formState.errors.maritalStatus?.message} {...form1.register('maritalStatus')}>
                {MARITAL_STATUSES.map((m) => (
                  <option key={m.value} value={m.value}>{lang === 'ta' ? m.ta : m.en}</option>
                ))}
              </FormSelect>

              <FormInput label="Religion" required error={form1.formState.errors.religion?.message} {...form1.register('religion')} />
              <FormInput label="Community" required error={form1.formState.errors.community?.message} {...form1.register('community')} />
              <FormInput label="Caste" required error={form1.formState.errors.caste?.message} {...form1.register('caste')} />
              <FormInput label="Native Place (Town / Village)" required error={form1.formState.errors.nativePlace?.message} {...form1.register('nativePlace')} />
              <FormSelect label="Native District" required error={form1.formState.errors.nativeDistrict?.message} {...form1.register('nativeDistrict')}>
                {TAMIL_DISTRICTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </FormSelect>
              <FormInput label="Current Location (City)" required error={form1.formState.errors.currentLocation?.message} {...form1.register('currentLocation')} />
              <FormInput
                label="Mobile Number (Private)"
                placeholder="9876543210"
                maxLength={10}
                hint="Stored in isolated profilePrivate; hidden from search."
                required
                error={form1.formState.errors.mobileNumber?.message}
                {...form1.register('mobileNumber')}
              />
              <FormInput
                label="Email Address (Private)"
                type="email"
                hint="Stored in isolated profilePrivate; never exposed publicly."
                required
                error={form1.formState.errors.email?.message}
                {...form1.register('email')}
              />
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="space-y-5">
            <h2 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300 border-b border-stone-200 dark:border-stone-800 pb-3">
              2. {t.registration.steps[1]}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormSelect label="Education Level" required error={form2.formState.errors.educationLevel?.message} {...form2.register('educationLevel')}>
                {EDUCATION_LEVELS.map((lvl) => (
                  <option key={lvl.value} value={lvl.value}>{lang === 'ta' ? lvl.ta : lvl.en}</option>
                ))}
              </FormSelect>
              <FormInput label="Qualification / Degree" required error={form2.formState.errors.qualification?.message} {...form2.register('qualification')} />
              <FormInput label="Institution / University" required error={form2.formState.errors.institution?.message} {...form2.register('institution')} />
              <FormInput label="Occupation / Role" required error={form2.formState.errors.occupation?.message} {...form2.register('occupation')} />
              <FormInput label="Company / Employer" required error={form2.formState.errors.company?.message} {...form2.register('company')} />
              <FormInput label="Work Location" required error={form2.formState.errors.workLocation?.message} {...form2.register('workLocation')} />
              <FormInput label="Monthly Salary (₹ INR)" type="number" required error={form2.formState.errors.monthlySalaryInr?.message} {...form2.register('monthlySalaryInr')} />
              <FormInput label="Annual Salary (₹ INR)" type="number" required error={form2.formState.errors.annualSalaryInr?.message} {...form2.register('annualSalaryInr')} />
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="space-y-5">
            <h2 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300 border-b border-stone-200 dark:border-stone-800 pb-3">
              3. {t.registration.steps[2]}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormInput label="Father's Name (Private)" required error={form3.formState.errors.fatherName?.message} {...form3.register('fatherName')} />
              <FormInput label="Father's Occupation" required error={form3.formState.errors.fatherOccupation?.message} {...form3.register('fatherOccupation')} />
              <FormInput label="Mother's Name (Private)" required error={form3.formState.errors.motherName?.message} {...form3.register('motherName')} />
              <FormInput label="Mother's Occupation" required error={form3.formState.errors.motherOccupation?.message} {...form3.register('motherOccupation')} />
              <FormInput label="Number of Brothers" type="number" min={0} error={form3.formState.errors.brothersCount?.message} {...form3.register('brothersCount')} />
              <FormInput label="Brothers Married" type="number" min={0} error={form3.formState.errors.brothersMarried?.message} {...form3.register('brothersMarried')} />
              <FormInput label="Number of Sisters" type="number" min={0} error={form3.formState.errors.sistersCount?.message} {...form3.register('sistersCount')} />
              <FormInput label="Sisters Married" type="number" min={0} error={form3.formState.errors.sistersMarried?.message} {...form3.register('sistersMarried')} />
              <FormInput label="Family Background" required error={form3.formState.errors.familyBackground?.message} {...form3.register('familyBackground')} />
              <FormInput label="Annual Family Income (₹ INR, Optional)" type="number" error={form3.formState.errors.familyIncomeInr?.message} {...form3.register('familyIncomeInr')} />
              <div className="sm:col-span-2">
                <FormTextarea label="Family Address (Strictly Private)" rows={3} required error={form3.formState.errors.familyAddress?.message} {...form3.register('familyAddress')} />
              </div>
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {step === 4 && (
          <div className="space-y-6">
            <h2 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300 border-b border-stone-200 dark:border-stone-800 pb-3">
              4. {t.registration.steps[3]}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <FormSelect label={t.horoscope.rasiLabel} required error={form4.formState.errors.rasi?.message} {...form4.register('rasi')}>
                {TAMIL_RASIS.map((r) => (
                  <option key={r.value} value={r.value}>{lang === 'ta' ? r.ta : r.en}</option>
                ))}
              </FormSelect>
              <FormSelect label={t.horoscope.nakshatraLabel} required error={form4.formState.errors.nakshatra?.message} {...form4.register('nakshatra')}>
                {TAMIL_NAKSHATRAS.map((n) => (
                  <option key={n.value} value={n.value}>{lang === 'ta' ? n.ta : n.en}</option>
                ))}
              </FormSelect>
              <FormSelect label={t.horoscope.lagnamLabel} required error={form4.formState.errors.lagnam?.message} {...form4.register('lagnam')}>
                {TAMIL_RASIS.map((r) => (
                  <option key={r.value} value={r.value}>{lang === 'ta' ? r.ta : r.en}</option>
                ))}
              </FormSelect>
              <FormInput label={t.horoscope.gothramLabel} required error={form4.formState.errors.gothram?.message} {...form4.register('gothram')} />
              <FormInput label={t.horoscope.birthDateLabel} type="date" required error={form4.formState.errors.birthDate?.message} {...form4.register('birthDate')} />
              <FormInput label={t.horoscope.birthTimeLabel} type="time" required error={form4.formState.errors.birthTime?.message} {...form4.register('birthTime')} />
              <div className="sm:col-span-2">
                <FormInput label={t.horoscope.birthPlaceLabel} required error={form4.formState.errors.birthPlace?.message} {...form4.register('birthPlace')} />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
              <SouthIndianChart
                title={t.horoscope.rasiChartTitle}
                subtitle={`${form4.watch('rasi')} • ${form4.watch('nakshatra')}`}
                houses={rasiChart}
                editable
                onChange={setRasiChart}
              />
              <SouthIndianChart
                title={t.horoscope.navamsamChartTitle}
                subtitle={`Lagnam: ${form4.watch('lagnam')}`}
                houses={navamsamChart}
                editable
                onChange={setNavamsamChart}
              />
            </div>

            <div className="rounded-xl border border-dashed border-maroon-700/40 dark:border-gold-400/40 p-4 space-y-2">
              <label className="block text-sm font-medium">{t.horoscope.uploadLabel}</label>
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                onChange={handleHoroscopeFile}
                className="text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-maroon-700 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-maroon-800"
              />
              {horoscopeUploadProgress !== null && (
                <div className="w-full max-w-xs space-y-1">
                  <div className="h-2 rounded-full bg-stone-200 overflow-hidden">
                    <div
                      className="h-full bg-maroon-700 transition-all"
                      style={{ width: `${horoscopeUploadProgress}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-charcoal-light">
                    <span>Uploading {horoscopeUploadProgress}%</span>
                    <button
                      type="button"
                      onClick={() => uploadAbortRef.current?.abort()}
                      className="text-red-600 font-semibold hover:underline"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
              {horoscopeDocName && (
                <div className="flex items-center gap-3 text-xs text-emerald-700 dark:text-emerald-300">
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="h-4 w-4" />
                    Attached (Private): {horoscopeDocName}
                  </span>
                  <button
                    type="button"
                    onClick={() => void removeHoroscopeSafely()}
                    className="text-red-600 hover:underline font-medium"
                  >
                    Remove
                  </button>
                </div>
              )}
              {horoscopeDocError && (
                <div className="space-y-2">
                  <ErrorState message={horoscopeDocError} />
                  {failedHoroscopeFile && (
                    <Button
                      size="sm"
                      variant="outline"
                      type="button"
                      onClick={() => void executeHoroscopeUpload(failedHoroscopeFile)}
                    >
                      Retry Horoscope Upload
                    </Button>
                  )}
                </div>
              )}
            </div>

            <p className="text-xs text-charcoal-light dark:text-stone-400">
              {t.common.disclaimerHoroscope}
            </p>
          </div>
        )}

        {/* STEP 5 */}
        {step === 5 && (
          <div className="space-y-6">
            <h2 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300 border-b border-stone-200 dark:border-stone-800 pb-3">
              5. {t.registration.steps[4]}
            </h2>

            {photoError && (
              <div className="space-y-2">
                <ErrorState message={photoError} />
                {failedPhotoTask && (
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onClick={() =>
                      void executePhotoUpload(
                        failedPhotoTask.file,
                        failedPhotoTask.kind as 'MAIN_PHOTO' | 'ADDITIONAL_PHOTO'
                      )
                    }
                  >
                    Retry Photo Upload
                  </Button>
                )}
              </div>
            )}

            {photoUploadProgress !== null && (
              <div className="space-y-1">
                <div className="h-2 rounded-full bg-stone-200 overflow-hidden">
                  <div
                    className="h-full bg-maroon-700 transition-all"
                    style={{ width: `${photoUploadProgress}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-charcoal-light">
                  <span>Uploading to Firebase Storage: {photoUploadProgress}%</span>
                  <button
                    type="button"
                    onClick={() => uploadAbortRef.current?.abort()}
                    className="text-red-600 font-semibold hover:underline"
                  >
                    Cancel Upload
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-700 p-5 space-y-3">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <ImagePlus className="h-4 w-4 text-maroon-700 dark:text-gold-400" />
                  Main Profile Photo (Required, max 5 MB)
                </h3>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleMainPhotoChange} className="text-xs" />
                {mainPhoto && (
                  <div className="relative w-44 h-52 rounded-xl overflow-hidden border border-gold-400">
                    <img src={mainPhoto.previewUrl} alt="Main profile preview" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => void removePhotoSafely(mainPhoto, true)}
                      className="absolute top-2 right-2 rounded-full bg-black/70 p-1.5 text-white"
                      aria-label="Remove main photo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-700 p-5 space-y-3">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <ImagePlus className="h-4 w-4 text-maroon-700 dark:text-gold-400" />
                  Additional Photos (Up to 4, max 5 MB each)
                </h3>
                <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={handleAdditionalPhotosChange} className="text-xs" />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {additionalPhotos.map((p) => (
                    <div key={p.id} className="relative rounded-lg overflow-hidden border h-24">
                      <img src={p.previewUrl} alt={p.name} className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => void removePhotoSafely(p, false)}
                        className="absolute top-1 right-1 rounded-full bg-black/70 p-1 text-white"
                        aria-label="Remove photo"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 6 */}
        {step === 6 && (
          <div className="space-y-5">
            <h2 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300 border-b border-stone-200 dark:border-stone-800 pb-3">
              6. {t.registration.steps[5]}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormInput label="Preferred Age (Min)" type="number" required error={form6.formState.errors.ageMin?.message} {...form6.register('ageMin')} />
              <FormInput label="Preferred Age (Max)" type="number" required error={form6.formState.errors.ageMax?.message} {...form6.register('ageMax')} />
              <FormSelect label="Preferred Height (Min)" required error={form6.formState.errors.heightMinCm?.message} {...form6.register('heightMinCm')}>
                {HEIGHT_OPTIONS.map((h) => (
                  <option key={h.cm} value={h.cm}>{h.label}</option>
                ))}
              </FormSelect>
              <FormSelect label="Preferred Height (Max)" required error={form6.formState.errors.heightMaxCm?.message} {...form6.register('heightMaxCm')}>
                {HEIGHT_OPTIONS.map((h) => (
                  <option key={h.cm} value={h.cm}>{h.label}</option>
                ))}
              </FormSelect>
              <FormInput label="Preferred Education" required error={form6.formState.errors.preferredEducation?.message} {...form6.register('preferredEducation')} />
              <FormInput label="Preferred Occupation" required error={form6.formState.errors.preferredOccupation?.message} {...form6.register('preferredOccupation')} />
              <FormInput label="Minimum Annual Salary (₹ INR)" type="number" required error={form6.formState.errors.minAnnualSalaryInr?.message} {...form6.register('minAnnualSalaryInr')} />
              <FormInput label="Preferred Location(s)" required error={form6.formState.errors.preferredLocation?.message} {...form6.register('preferredLocation')} />
              <FormInput label="Preferred Rasi (Optional)" error={form6.formState.errors.preferredRasi?.message} {...form6.register('preferredRasi')} />
              <FormInput label="Preferred Nakshatra (Optional)" error={form6.formState.errors.preferredNakshatra?.message} {...form6.register('preferredNakshatra')} />
              <div className="sm:col-span-2">
                <FormTextarea label="Family & Values Preferences" rows={3} required error={form6.formState.errors.familyPreferences?.message} {...form6.register('familyPreferences')} />
              </div>
            </div>
          </div>
        )}

        {/* STEP 7 */}
        {step === 7 && (
          <div className="space-y-6">
            <h2 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300 border-b border-stone-200 dark:border-stone-800 pb-3">
              7. {t.registration.steps[6]}
            </h2>

            {paymentError && <ErrorState message={paymentError} />}

            <div className="rounded-2xl border border-gold-400/60 bg-warm-cream/80 dark:bg-stone-800 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-lg font-bold text-maroon-700 dark:text-gold-300">
                    {t.registration.paymentNoticeTitle}
                  </h3>
                  <p className="text-xs text-charcoal-muted dark:text-stone-400">
                    Applicant: {step1Data.fullName || 'New Member'} ({step1Data.memberRole})
                  </p>
                </div>
                <span className="font-serif text-3xl font-bold text-maroon-700 dark:text-gold-300">
                  ₹100
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-white dark:bg-stone-900 p-3 border border-stone-200 dark:border-stone-700">
                  <span className="block text-charcoal-light">Payment Status</span>
                  <span className="font-semibold text-amber-700 dark:text-amber-400">{paymentStatus}</span>
                </div>
                <div className="rounded-xl bg-white dark:bg-stone-900 p-3 border border-stone-200 dark:border-stone-700">
                  <span className="block text-charcoal-light">Matrimony ID</span>
                  <span className="font-semibold">{matrimonyId ?? 'Allocated after server verification'}</span>
                </div>
                <div className="rounded-xl bg-white dark:bg-stone-900 p-3 border border-stone-200 dark:border-stone-700">
                  <span className="block text-charcoal-light">Profile Status</span>
                  <span className="font-semibold">{profileStatus}</span>
                </div>
              </div>

              {(paymentPhase === 'SUCCESS' || paymentStatus === 'PAID') ? (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/30 dark:border-emerald-900 p-4 space-y-2 text-sm text-emerald-900 dark:text-emerald-200">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    Payment Verified — Matrimony ID: {matrimonyId}
                  </div>
                  {paymentReceipt && (
                    <div className="text-xs grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1">
                      <p><strong>Receipt #:</strong> {paymentReceipt.receiptNumber}</p>
                      <p><strong>Transaction ID:</strong> {paymentReceipt.transactionId}</p>
                      <p><strong>Order ID:</strong> {paymentReceipt.razorpayOrderId}</p>
                      <p><strong>Status:</strong> {paymentReceipt.status}</p>
                    </div>
                  )}
                  <div className="pt-2 flex flex-wrap gap-2">
                    {activeOrderId && (
                      <Button type="button" size="sm" variant="outline" onClick={() => void handleDownloadReceipt()}>
                        Download Receipt
                      </Button>
                    )}
                    <Button type="button" size="sm" variant="primary" onClick={() => setStep(8)}>
                      View Pending Approval Confirmation →
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Button
                    type="button"
                    loading={
                      paymentPhase === 'CREATING_ORDER' ||
                      paymentPhase === 'AWAITING_CHECKOUT' ||
                      paymentPhase === 'VERIFYING_SERVER'
                    }
                    onClick={() => void handlePayWithRazorpay()}
                    leftIcon={<CreditCard className="h-4 w-4" />}
                  >
                    {paymentPhase === 'CREATING_ORDER'
                      ? 'Creating Order...'
                      : paymentPhase === 'AWAITING_CHECKOUT'
                        ? 'Complete Razorpay Checkout...'
                        : paymentPhase === 'VERIFYING_SERVER'
                          ? 'Verifying Signature on Server...'
                          : paymentPhase === 'FAILED'
                            ? 'Retry ₹100 Payment'
                            : 'Pay ₹100 Now via Razorpay'}
                  </Button>
                  {activeOrderId && paymentPhase === 'FAILED' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleReconcileOrder()}
                    >
                      Verify / Reconcile Order
                    </Button>
                  )}
                  <span className="inline-flex items-center gap-1.5 text-xs text-charcoal-light">
                    <Lock className="h-3.5 w-3.5" />
                    Authoritative server HMAC &amp; webhook verification required.
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 8 */}
        {step === 8 && (
          <div className="space-y-6">
            <h2 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300 border-b border-stone-200 dark:border-stone-800 pb-3">
              8. {t.registration.steps[7]}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <Card className="p-4 space-y-1.5 bg-warm-cream/40 dark:bg-stone-800/50">
                <h3 className="font-semibold text-maroon-700 dark:text-gold-300">Personal &amp; Location</h3>
                <p><strong>Name:</strong> {step1Data.fullName || '—'}</p>
                <p><strong>Role:</strong> {step1Data.memberRole}</p>
                <p><strong>DOB / Age:</strong> {step1Data.dob} ({calculateAgeFromDob(step1Data.dob)} yrs)</p>
                <p><strong>District:</strong> {step1Data.nativeDistrict}</p>
              </Card>

              <Card className="p-4 space-y-1.5 bg-warm-cream/40 dark:bg-stone-800/50">
                <h3 className="font-semibold text-maroon-700 dark:text-gold-300">Career &amp; Family</h3>
                <p><strong>Qualification:</strong> {step2Data.qualification || '—'}</p>
                <p><strong>Occupation:</strong> {step2Data.occupation || '—'}</p>
                <p><strong>Work Location:</strong> {step2Data.workLocation || '—'}</p>
                <p><strong>Family Background:</strong> {step3Data.familyBackground}</p>
              </Card>

              <Card className="p-4 space-y-1.5 bg-warm-cream/40 dark:bg-stone-800/50">
                <h3 className="font-semibold text-maroon-700 dark:text-gold-300">Horoscope Summary</h3>
                <p><strong>Rasi:</strong> {step4Data.rasi}</p>
                <p><strong>Nakshatra:</strong> {step4Data.nakshatra}</p>
                <p><strong>Lagnam:</strong> {step4Data.lagnam}</p>
                <p><strong>Jathagam File:</strong> {horoscopeDocName ?? 'Optional / Not attached'}</p>
              </Card>

              <Card className="p-4 space-y-1.5 bg-warm-cream/40 dark:bg-stone-800/50">
                <h3 className="font-semibold text-maroon-700 dark:text-gold-300">Lifecycle Status</h3>
                <p><strong>Matrimony ID:</strong> {matrimonyId ?? 'Allocated upon payment verification'}</p>
                <p><strong>Payment:</strong> {paymentStatus}</p>
                <p><strong>Current Status:</strong> {profileStatus}</p>
              </Card>
            </div>

            {profileStatus === 'PENDING_PAYMENT' || profileStatus === 'PENDING_APPROVAL' ? (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-900 p-4 flex items-start gap-3 text-sm text-emerald-900 dark:text-emerald-200">
                <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5 text-emerald-600" />
                <div>
                  <p className="font-semibold">
                    {profileStatus === 'PENDING_APPROVAL'
                      ? 'Profile Submitted — Pending Administrator Approval'
                      : 'Registration Submitted — Awaiting ₹100 Payment Verification'}
                  </p>
                  <p className="text-xs mt-1">
                    Your profile remains hidden from search until payment verification and
                    administrator approval are both complete.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 dark:border-stone-800 p-4">
                <p className="text-xs text-charcoal-muted dark:text-stone-400">
                  Submit to validate all fields on the server and transition to Pending Payment.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  loading={submitting}
                  onClick={handleRealSubmit}
                >
                  {t.common.submit}
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Wizard Navigation Footer */}
        <div className="pt-4 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            leftIcon={<ChevronLeft className="h-4 w-4" />}
          >
            {t.common.back}
          </Button>

          {step < 8 ? (
            <Button type="button" onClick={handleStepNext}>
              <span>{t.common.next}</span>
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              loading={savingDraft}
              onClick={() => void persistDraft(step)}
            >
              <Save className="h-4 w-4" />
              {t.common.saveAndContinueLater}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
};
