import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { httpsCallable } from 'firebase/functions';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FormInput, FormTextarea } from '@/components/ui/Input';
import { ErrorState, SampleDataBanner } from '@/components/ui/StateBlocks';

const contactSchema = z.object({
  name: z.string().min(2, 'Please enter your name'),
  email: z.string().email('Enter a valid email address'),
  subject: z.string().min(4, 'Subject is required'),
  message: z.string().min(10, 'Please enter at least 10 characters'),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export const ContactPage: React.FC = () => {
  const { lang, t } = useI18n();
  const { isFirebaseConfigured } = useAuth();
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
  });

  const onSubmit = async (values: ContactFormValues) => {
    setErrorMsg(null);
    if (!isFirebaseConfigured || !functions) {
      setSubmittedId('PREVIEW');
      reset();
      return;
    }
    try {
      const fn = httpsCallable<ContactFormValues, { ok: boolean; inquiryId: string }>(
        functions,
        'submitSupportInquiry'
      );
      const res = await fn(values);
      setSubmittedId(res.data.inquiryId);
      reset();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-maroon-700 dark:text-gold-300">
          {t.nav.contact}
        </h1>
        <p className="mt-2 text-charcoal-muted dark:text-stone-300">
          {lang === 'ta'
            ? 'பதிவு உதவி, சரிபார்ப்பு கேள்விகள் அல்லது தனியுரிமை புகார்களுக்கு எங்கள் சமூக ஆதரவு மையத்தைத் தொடர்பு கொள்ளவும்.'
            : 'Reach our community support desk for registration assistance, verification questions, or privacy concerns.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-4">
          <Card className="p-6 space-y-4">
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-maroon-700 dark:text-gold-400 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold">
                  {lang === 'ta' ? 'ஆதரவு மின்னஞ்சல்' : 'Support Email'}
                </h3>
                <p className="text-sm text-charcoal-muted dark:text-stone-400">
                  support@thirumanasangamam.org
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="h-5 w-5 text-maroon-700 dark:text-gold-400 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold">
                  {lang === 'ta' ? 'உதவி நேரம்' : 'Helpline Hours'}
                </h3>
                <p className="text-sm text-charcoal-muted dark:text-stone-400">
                  Mon – Sat, 9:30 AM – 6:30 PM IST
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-maroon-700 dark:text-gold-400 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold">
                  {lang === 'ta' ? 'சமூக அலுவலகம்' : 'Community Office'}
                </h3>
                <p className="text-sm text-charcoal-muted dark:text-stone-400">
                  Chennai & Madurai Regional Chapters, Tamil Nadu
                </p>
              </div>
            </div>
          </Card>
        </div>

        <div className="md:col-span-7">
          <Card className="p-6 space-y-4">
            {!isFirebaseConfigured && (
              <SampleDataBanner message="Firebase is not configured yet; inquiries remain in local preview mode." />
            )}
            {errorMsg && <ErrorState message={errorMsg} />}

            {submittedId ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
                <h2 className="font-serif text-xl font-semibold">
                  {submittedId === 'PREVIEW'
                    ? lang === 'ta'
                      ? 'விசாரணை சரிபார்க்கப்பட்டது (முன்னோட்டம்)'
                      : 'Inquiry Validated (Preview Mode)'
                    : lang === 'ta'
                      ? 'உங்கள் கோரிக்கை வெற்றிகரமாகப் பதிவு செய்யப்பட்டது'
                      : 'Support Inquiry Submitted'}
                </h2>
                <p className="text-sm text-charcoal-muted dark:text-stone-400">
                  {submittedId === 'PREVIEW'
                    ? 'Form validation succeeded. Connect Firebase configuration to dispatch tickets to administrators.'
                    : `Reference ID: ${submittedId}. Our moderation desk will reply to your email address.`}
                </p>
                <Button variant="outline" onClick={() => setSubmittedId(null)}>
                  {lang === 'ta' ? 'மற்றொரு செய்தி அனுப்பு' : 'Send Another Message'}
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <FormInput
                  label={lang === 'ta' ? 'முழுப் பெயர்' : 'Full Name'}
                  required
                  error={errors.name?.message}
                  {...register('name')}
                />
                <FormInput
                  label={t.auth.emailLabel}
                  type="email"
                  required
                  error={errors.email?.message}
                  {...register('email')}
                />
                <FormInput
                  label={lang === 'ta' ? 'பொருள் (Subject)' : 'Subject'}
                  required
                  error={errors.subject?.message}
                  {...register('subject')}
                />
                <FormTextarea
                  label={lang === 'ta' ? 'செய்தி' : 'Message'}
                  rows={4}
                  required
                  error={errors.message?.message}
                  {...register('message')}
                />
                <Button type="submit" loading={isSubmitting} className="w-full">
                  {lang === 'ta' ? 'செய்தி அனுப்பு' : 'Send Message'}
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
