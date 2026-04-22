"use client";

import { useState } from 'react';
import { z } from 'zod';
import { Building2, Mail } from 'lucide-react';
import PhoneInput from 'react-phone-number-input/input';
import 'react-phone-number-input/style.css';
import { checkEmailAvailability } from '../actions';
import { dealerCredentialsSchema } from '@/lib/validations/register';

const input = (error: boolean) =>
  `w-full rounded-lg border bg-white py-3 pl-11 pr-4 text-sm text-black outline-none transition-colors placeholder:text-neutral-5 focus:border-primary focus:ring-1 focus:ring-primary ${
    error ? 'border-error' : 'border-neutral-7'
  }`;

interface Props {
  businessName: string;
  email: string;
  phone: string;
  onChange: (
    field: 'businessName' | 'email' | 'phone',
    value: string,
  ) => void;
  onNext: () => void;
}

export default function DealerCredentialsStep({
  businessName,
  email,
  phone,
  onChange,
  onNext,
}: Props) {
  const [touched, setTouched] = useState({
    businessName: false,
    email: false,
    phone: false,
  });
  const [emailTaken, setEmailTaken] = useState(false);
  const [checking, setChecking] = useState(false);

  const touch = (field: keyof typeof touched) =>
    setTouched((prev) => ({ ...prev, [field]: true }));

  const result = dealerCredentialsSchema.safeParse({
    businessName,
    email,
    phone,
  });
  const fieldErrors = result.success ? {} : z.flattenError(result.error).fieldErrors;

  const fieldError = (
    field: 'businessName' | 'email' | 'phone',
  ) => (touched[field] ? (fieldErrors[field]?.[0] ?? '') : '');

  const businessNameError = fieldError('businessName');
  const emailError = fieldError('email') || (emailTaken ? 'This email is already registered' : '');
  const phoneError = fieldError('phone');

  const handleContinue = async () => {
    setTouched({
      businessName: true,
      email: true,
      phone: true,
    });

    if (!result.success) return;

    setChecking(true);
    const { available } = await checkEmailAvailability(email);
    setChecking(false);

    if (!available) {
      setEmailTaken(true);
      return;
    }

    onNext();
  };

  return (
    <div className="dealer-credentials-step space-y-4">
      <div>
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Business Name <span className="text-error">*</span>
        </label>
        <div className="relative">
          <Building2
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5"
            size={18}
          />
          <input
            type="text"
            value={businessName}
            onChange={(e) => onChange('businessName', e.target.value)}
            onBlur={() => touch('businessName')}
            placeholder="London Watch Co Ltd"
            className={input(!!businessNameError)}
          />
        </div>
        {businessNameError && <p className="mt-1 text-xs text-error">{businessNameError}</p>}
      </div>

      <div>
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
            value={email}
            onChange={(e) => {
              onChange('email', e.target.value);
              setEmailTaken(false);
            }}
            onBlur={() => touch('email')}
            placeholder="dealer@example.com"
            className={input(!!emailError)}
          />
        </div>
        {emailError && <p className="mt-1 text-xs text-error">{emailError}</p>}
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Phone Number <span className="text-error">*</span>
        </label>
        <PhoneInput
          country="GB"
          value={phone}
          onChange={(val) => onChange('phone', val ?? '')}
          onBlur={() => touch('phone')}
          placeholder="07123 456789"
          className={`phone-input-wrapper w-full rounded-lg border bg-white px-3 py-3 text-sm transition-colors ${
            phoneError ? 'border-error' : 'border-neutral-7'
          }`}
        />
        {phoneError && <p className="mt-1 text-xs text-error">{phoneError}</p>}
      </div>

      <button
        onClick={handleContinue}
        disabled={checking}
        className="mt-2 w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {checking ? 'Checking...' : 'Continue'}
      </button>
    </div>
  );
}
