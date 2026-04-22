"use client";

import { useState, useCallback } from "react";
import { Mail, User } from "lucide-react";
import { checkEmailAvailability } from "../actions";
import { z } from "zod";
import { aboutYouSchema } from "@/lib/validations/register";
import PhoneInput from "react-phone-number-input/input";
import "react-phone-number-input/style.css";

const input = (error: boolean) =>
  `w-full rounded-lg border bg-white py-3 pl-11 pr-4 text-sm text-black outline-none transition-colors placeholder:text-neutral-5 focus:border-primary focus:ring-1 focus:ring-primary ${
    error ? "border-error" : "border-neutral-7"
  }`;

interface Props {
  fullName: string;
  email: string;
  phone: string;
  onChange: (field: "fullName" | "email" | "phone", value: string) => void;
  onNext: () => void;
}

export default function AboutYouStep({ fullName, email, phone, onChange, onNext }: Props) {
  const [touched, setTouched] = useState({ fullName: false, email: false, phone: false });

  const handlePhoneChange = useCallback(
    (val?: string) => onChange('phone', val ?? ''),
    [onChange],
  );
  const [emailTaken, setEmailTaken] = useState(false);
  const [checking, setChecking] = useState(false);

  const touch = (field: keyof typeof touched) =>
    setTouched((prev) => ({ ...prev, [field]: true }));

  // Validate current values against schema, pick per-field errors
  const result = aboutYouSchema.safeParse({ fullName, email, phone });
  const fieldErrors = result.success ? {} : z.flattenError(result.error).fieldErrors;
  const fieldError = (field: "fullName" | "email" | "phone") =>
    touched[field] ? (fieldErrors[field]?.[0] ?? "") : "";

  const nameError = fieldError("fullName");
  const emailError = fieldError("email") || (emailTaken ? "This email is already registered" : "");
  const phoneError = fieldError("phone");

  const handleContinue = async () => {
    setTouched({ fullName: true, email: true, phone: true });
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
    // about-you-step: name, email, phone fields
    <div className="about-you-step space-y-4">

      {/* about-you-step__full-name */}
      <div className="about-you-step__field about-you-step__field--full-name">
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Full Name <span className="text-error">*</span>
        </label>
        <div className="relative">
          <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5" size={18} />
          <input
            type="text"
            value={fullName}
            onChange={(e) => onChange("fullName", e.target.value)}
            onBlur={() => touch("fullName")}
            placeholder="John Doe"
            className={input(!!nameError)}
          />
        </div>
        {nameError && <p className="mt-1 text-xs text-error">{nameError}</p>}
      </div>

      {/* about-you-step__email */}
      <div className="about-you-step__field about-you-step__field--email">
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Email Address <span className="text-error">*</span>
        </label>
        <div className="relative">
          <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5" size={18} />
          <input
            type="email"
            value={email}
            onChange={(e) => {
              onChange("email", e.target.value);
              setEmailTaken(false);
            }}
            onBlur={() => touch("email")}
            placeholder="you@example.com"
            className={input(!!emailError)}
          />
        </div>
        {emailError && <p className="mt-1 text-xs text-error">{emailError}</p>}
      </div>

      {/* about-you-step__phone */}
      <div className="about-you-step__field about-you-step__field--phone">
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Phone Number <span className="text-error">*</span>
        </label>
        <PhoneInput
          country="GB"
          value={phone}
          onChange={handlePhoneChange}
          onBlur={() => touch("phone")}
          placeholder="07123 456789"
          className={`phone-input-wrapper w-full rounded-lg border bg-white px-3 py-3 text-sm transition-colors ${
            phoneError ? "border-error" : "border-neutral-7"
          }`}
        />
        {phoneError && <p className="mt-1 text-xs text-error">{phoneError}</p>}
      </div>

      {/* about-you-step__continue-btn */}
      <button
        onClick={handleContinue}
        disabled={checking}
        className="about-you-step__continue-btn mt-2 w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        {checking ? "Checking…" : "Continue"}
      </button>

    </div>
  );
}
