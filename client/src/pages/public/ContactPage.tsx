import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Clock, Mail, MapPin } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { GlassPanel } from '../../components/ui/Glass';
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

      <div className="grid md:grid-cols-5 gap-6">
        <div className="md:col-span-2 glass-brand text-white rounded-[26px] p-7 sm:p-8 space-y-6">
          <h3 className="font-serif text-2xl font-bold text-[#F4D078]">
            {t('contact.officeTitle')}
          </h3>
          <div className="space-y-4 text-sm text-white/85">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#D9A441] shrink-0" />
              <span>{t('contact.officeAddress')}</span>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#D9A441] shrink-0" />
              <span>{t('contact.officeEmail')}</span>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#D9A441] shrink-0" />
              <span>{t('contact.officeHours')}</span>
            </div>
          </div>
        </div>

        <GlassPanel className="md:col-span-3 p-7 sm:p-8">
          {submitted ? (
            <div className="py-8 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h3 className="text-xl font-serif font-bold text-[#25212A]">
                {t('contact.successTitle')}
              </h3>
              <p className="text-sm text-[#77717D]">{t('contact.successBody')}</p>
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
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#25212A]">
                  {t('contact.message')}
                </label>
                <textarea
                  rows={4}
                  {...register('message')}
                  className="w-full px-3.5 py-2.5 rounded-[13px] glass-input text-sm text-[#25212A] focus:outline-none"
                />
                {errors.message && (
                  <p role="alert" className="text-xs text-red-600 font-medium">
                    {errors.message.message}
                  </p>
                )}
              </div>
              <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
                {isSubmitting ? t('contact.sending') : t('contact.send')}
              </Button>
            </form>
          )}
        </GlassPanel>
      </div>
    </div>
  );
}
