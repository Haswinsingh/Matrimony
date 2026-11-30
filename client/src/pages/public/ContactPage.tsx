import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Clock, Mail, MapPin } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { SectionHeading } from '../../components/ui/SectionHeading';

export function ContactPage() {
  const { t } = useTranslation();
  const [submitted, setSubmitted] = useState(false);

  const contactSchema = z.object({
    name: z.string().trim().min(2, t('contact.errName')),
    email: z.string().trim().email(t('contact.errEmail')),
    subject: z.string().trim().min(2, t('contact.errSubject')),
    message: z.string().trim().min(10, t('contact.errMessage')),
  });

  type ContactValues = z.infer<typeof contactSchema>;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
  });

  const onSubmit = async () => {
    setSubmitted(true);
    reset();
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <SectionHeading title={t('contact.title')} subtitle={t('contact.subtitle')} />

      <div className="grid md:grid-cols-5 gap-8">
        <div className="md:col-span-2 bg-[#6B1D2F] text-white rounded-2xl p-7 space-y-6">
          <h3 className="font-serif text-xl font-bold text-[#D4AF37]">
            {t('contact.officeTitle')}
          </h3>
          <div className="space-y-4 text-sm text-white/85">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#D4AF37] shrink-0" />
              <span>{t('contact.officeAddress')}</span>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#D4AF37] shrink-0" />
              <span>{t('contact.officeEmail')}</span>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#D4AF37] shrink-0" />
              <span>{t('contact.officeHours')}</span>
            </div>
          </div>
        </div>

        <div className="md:col-span-3 bg-white rounded-2xl border border-[#D4AF37]/30 p-7 shadow-sm">
          {submitted ? (
            <div className="py-8 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h3 className="text-lg font-serif font-bold text-[#221F1F]">
                {t('contact.successTitle')}
              </h3>
              <p className="text-sm text-[#221F1F]/75">{t('contact.successBody')}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <Input
                label={t('contact.name')}
                error={errors.name?.message}
                {...register('name')}
              />
              <Input
                label={t('contact.email')}
                type="email"
                error={errors.email?.message}
                {...register('email')}
              />
              <Input
                label={t('contact.subject')}
                error={errors.subject?.message}
                {...register('subject')}
              />
              <div className="space-y-1">
                <label className="block text-sm font-medium text-[#221F1F]">
                  {t('contact.message')}
                </label>
                <textarea
                  rows={4}
                  {...register('message')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60 focus:border-[#6B1D2F]"
                />
                {errors.message && (
                  <p role="alert" className="text-xs text-red-600">
                    {errors.message.message}
                  </p>
                )}
              </div>
              <Button type="submit" isLoading={isSubmitting} className="w-full">
                {isSubmitting ? t('contact.sending') : t('contact.send')}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
