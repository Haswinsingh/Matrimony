import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, MapPin, Phone, CheckCircle2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FormInput, FormTextarea } from '@/components/ui/Input';

const contactSchema = z.object({
  name: z.string().min(2, 'Please enter your name'),
  email: z.string().email('Enter a valid email address'),
  subject: z.string().min(4, 'Subject is required'),
  message: z.string().min(10, 'Please enter at least 10 characters'),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export const ContactPage: React.FC = () => {
  const [submitted, setSubmitted] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
  });

  const onSubmit = async () => {
    setSubmitted(true);
    reset();
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-maroon-700 dark:text-gold-300">
          Contact Us
        </h1>
        <p className="mt-2 text-charcoal-muted dark:text-stone-300">
          Reach our community support desk for registration assistance, verification questions, or
          privacy concerns.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-4">
          <Card className="p-6 space-y-4">
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-maroon-700 dark:text-gold-400 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold">Support Email</h3>
                <p className="text-sm text-charcoal-muted dark:text-stone-400">
                  support@thirumanasangamam.org
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="h-5 w-5 text-maroon-700 dark:text-gold-400 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold">Helpline Hours</h3>
                <p className="text-sm text-charcoal-muted dark:text-stone-400">
                  Mon – Sat, 9:30 AM – 6:30 PM IST
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-maroon-700 dark:text-gold-400 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold">Community Office</h3>
                <p className="text-sm text-charcoal-muted dark:text-stone-400">
                  Chennai & Madurai Regional Chapters, Tamil Nadu
                </p>
              </div>
            </div>
          </Card>
        </div>

        <div className="md:col-span-7">
          <Card className="p-6">
            {submitted ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
                <h2 className="font-serif text-xl font-semibold">Inquiry Recorded (UI Preview)</h2>
                <p className="text-sm text-charcoal-muted dark:text-stone-400">
                  Your form passed validation. Live ticket dispatch will connect to Cloud Functions
                  in Phase 3.
                </p>
                <Button variant="outline" onClick={() => setSubmitted(false)}>
                  Send Another Message
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <FormInput
                  label="Full Name"
                  required
                  error={errors.name?.message}
                  {...register('name')}
                />
                <FormInput
                  label="Email Address"
                  type="email"
                  required
                  error={errors.email?.message}
                  {...register('email')}
                />
                <FormInput
                  label="Subject"
                  required
                  error={errors.subject?.message}
                  {...register('subject')}
                />
                <FormTextarea
                  label="Message"
                  rows={4}
                  required
                  error={errors.message?.message}
                  {...register('message')}
                />
                <Button type="submit" loading={isSubmitting} className="w-full">
                  Send Message
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
