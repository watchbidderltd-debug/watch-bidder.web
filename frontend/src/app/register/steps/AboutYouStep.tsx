"use client";

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, User, Phone } from 'lucide-react';
import { AsYouType } from 'libphonenumber-js';
import { checkEmailAvailability } from '../actions';
import { aboutYouSchema, type AboutYouValues } from '@/lib/validations/register';

const inputCls = (error: boolean) =>
  `w-full rounded-lg border bg-white py-3 pl-11 pr-4 text-sm text-black outline-none transition-colors placeholder:text-neutral-5 focus:border-primary focus:ring-1 focus:ring-primary ${
    error ? 'border-error' : 'border-neutral-7'
  }`;

interface Props {
  defaultValues: AboutYouValues;
  onComplete: (values: AboutYouValues) => void;
}

export default function AboutYouStep({ defaultValues, onComplete }: Props) {
  const [checking, setChecking] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<AboutYouValues>({
    resolver: zodResolver(aboutYouSchema),
    defaultValues,
  });

  const onSubmit = async (values: AboutYouValues) => {
    setChecking(true);
    const { available, hasIncompleteRegistration } = await checkEmailAvailability(values.email);
    setChecking(false);

    if (!available) {
      setError('email', {
        message: hasIncompleteRegistration
          ? 'You already started registration with this email. Sign in to continue.'
          : 'This email is already registered. Please sign in instead.',
      });
      return;
    }

    onComplete(values);
  };

  return (
    <form
      className="about-you-step space-y-4"
      onSubmit={handleSubmit(onSubmit)}
      noValidate
    >
      {/* about-you-step__full-name */}
      <div className="about-you-step__field about-you-step__field--full-name">
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Full Name <span className="text-error">*</span>
        </label>
        <div className="relative">
          <User
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5"
            size={18}
          />
          <input
            type="text"
            placeholder="John Doe"
            className={inputCls(!!errors.fullName)}
            {...register('fullName')}
          />
        </div>
        {errors.fullName && (
          <p className="mt-1 text-xs text-error">{errors.fullName.message}</p>
        )}
      </div>

      {/* about-you-step__email */}
      <div className="about-you-step__field about-you-step__field--email">
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Email Address <span className="text-error">*</span>
        </label>
        <div className="relative">
          <Mail
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5"
            size={18}
          />
          <input
            type="email"
            placeholder="you@example.com"
            className={inputCls(!!errors.email)}
            {...register('email')}
          />
        </div>
        {errors.email && (
          <p className="mt-1 text-xs text-error">{errors.email.message}</p>
        )}
      </div>

      {/* about-you-step__phone */}
      <div className="about-you-step__field about-you-step__field--phone">
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Phone Number <span className="text-error">*</span>
        </label>
        <div className="relative">
          <Phone
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5"
            size={18}
          />
          <Controller
            name="phone"
            control={control}
            render={({ field }) => (
              <input
                type="tel"
                placeholder="07123 456789"
                className={inputCls(!!errors.phone)}
                value={field.value}
                onBlur={field.onBlur}
                onChange={(e) => {
                  field.onChange(new AsYouType('GB').input(e.target.value));
                }}
              />
            )}
          />
        </div>
        {errors.phone && (
          <p className="mt-1 text-xs text-error">{errors.phone.message}</p>
        )}
      </div>

      {/* about-you-step__continue-btn */}
      <button
        type="submit"
        disabled={checking}
        className="about-you-step__continue-btn mt-2 w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        {checking ? 'Checking…' : 'Continue'}
      </button>
    </form>
  );
}
