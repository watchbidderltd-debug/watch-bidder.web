"use client";

import { useState, useCallback } from 'react';
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AccountTypeStep from "./steps/AccountTypeStep";
import AboutYouStep from "./steps/AboutYouStep";
import PasswordStep from "./steps/PasswordStep";
import PostalCodeStep from "./steps/PostalCodeStep";
import ConfirmationStep from "./steps/ConfirmationStep";
import DealerAddressStep from './steps/DealerAddressStep';
import DealerReviewStep from './steps/DealerReviewStep';

type AccountType = "seller" | "dealer" | "";

const SELLER_STEPS = [
  { title: "Account Type", subtitle: "Choose how you'd like to use Luvore" },
  { title: "About You", subtitle: "Your name and contact details" },
  { title: "Set Password", subtitle: "Secure your account" },
  { title: "Your Location", subtitle: "Help us connect you with nearby dealers" },
  { title: "Confirmation", subtitle: "Review and complete registration" },
];

const DEALER_STEPS = [
  { title: "Account Type", subtitle: "Choose how you'd like to use Luvore" },
  { title: 'About You', subtitle: 'Your name and contact details' },
  {
    title: 'Set Password',
    subtitle: 'Secure your account',
  },
  { title: 'Business Details', subtitle: 'Verify your dealership' },
  { title: 'Confirmation', subtitle: 'Review and submit your application' },
];

interface FormState {
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  postalCode: string;
  postalArea: string;
  businessAddress: string;
  addressPlaceId: string;
  addressLatitude: string;
  addressLongitude: string;
  city: string;
  documents: File[];
}

interface RegisterFlowProps {
  initialRole?: AccountType;
}

export default function RegisterFlow({ initialRole = '' }: RegisterFlowProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [accountType, setAccountType] = useState<AccountType>(initialRole);
  const [form, setForm] = useState<FormState>({
    fullName: "",
    businessName: '',
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    postalCode: "",
    postalArea: "",
    businessAddress: '',
    addressPlaceId: '',
    addressLatitude: '',
    addressLongitude: '',
    city: '',
    documents: [],
  });

  const updateField = useCallback(
    (field: keyof FormState, value: string | File[]) =>
      setForm((prev) => ({ ...prev, [field]: value })),
    [],
  );

  const steps = accountType === "dealer" ? DEALER_STEPS : SELLER_STEPS;
  const totalSteps = steps.length;
  const stepLabel = steps[currentStep - 1];

  const handleNext = () => {
    if (currentStep < totalSteps) setCurrentStep((s) => s + 1);
  };

  const handleBack = () => {
    if (currentStep > 1) setCurrentStep((s) => s - 1);
  };

  return (
    // register-layout: two-column split (decorative left + form right)
    <div className="register-layout flex flex-col md:flex-row min-h-screen font-montserrat">

      {/* ── REGISTER LEFT PANEL ── decorative dark side */}
      <div
        className="register-left-panel relative hidden md:flex w-[48%] shrink-0 flex-col items-center justify-center overflow-hidden"
        style={{ backgroundColor: "#111023" }}
      >
        {/* register-left-panel__grid-overlay: diagonal repeating lines */}
        <div
          className="register-left-panel__grid-overlay pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "repeating-linear-gradient(135deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 40px)",
          }}
        />

        {/* register-left-panel__content */}
        <div className="register-left-panel__content relative z-10 flex flex-col items-center px-16">

          {/* register-left-panel__watch-icon */}
          <div className="register-left-panel__watch-icon mb-12 flex h-64 w-64 items-center justify-center rounded-full border border-white/10 bg-white/5">
            <span className="text-[100px]">⌚</span>
          </div>

          <h2 className="mb-4 text-center text-[32px] font-semibold text-white">
            Join the world&apos;s most exclusive watch marketplace.
          </h2>
          <p className="mb-16 text-center text-base text-white/70">
            Whether you&apos;re selling a treasured timepiece or sourcing rare watches for your collection.
          </p>

          {/* register-left-panel__step-dots */}
          <div className="register-left-panel__step-dots flex gap-2">
            {steps.map((_, i) => (
              <span
                key={i}
                className={`h-2 rounded-full transition-all duration-300 ${
                  i < currentStep ? "w-6 bg-primary" : "w-2 bg-white/30"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
      {/* ── /REGISTER LEFT PANEL ── */}

      {/* ── REGISTER RIGHT PANEL ── form side */}
      <div className="register-right-panel flex flex-1 flex-col bg-white">

        {/* register-progress-bar: fills as user advances through steps */}
        <div className="register-progress-bar h-1.5 w-full bg-neutral-8">
          <div
            className="register-progress-bar__fill h-full rounded-r-full bg-primary transition-all duration-500"
            style={{ width: `${(currentStep / totalSteps) * 100}%` }}
          />
        </div>

        {/* register-form-container: centers the form card */}
        <div className="register-form-container flex flex-1 items-center justify-center px-6 py-8 md:px-8 md:py-0">
          <div className="register-form-card w-full max-w-110">

            {/* register-step-nav: back button + step counter */}
            <div className="register-step-nav mb-6 flex items-center justify-between">
              <button
                onClick={handleBack}
                className={`flex items-center gap-1 text-sm font-medium text-neutral-3 hover:text-black transition-colors ${
                  currentStep === 1 ? "invisible" : ""
                }`}
              >
                <ArrowLeft size={16} /> Back
              </button>

              {/* register-step-nav__dots: visible on mobile only (desktop shows dots on left panel) */}
              <div className="register-step-nav__dots flex items-center gap-1.5 md:hidden">
                {steps.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      i < currentStep ? "w-5 bg-primary" : "w-1.5 bg-neutral-7"
                    }`}
                  />
                ))}
              </div>

              <span className="register-step-nav__counter hidden md:block text-xs font-semibold tracking-widest text-neutral-5 uppercase">
                Step {String(currentStep).padStart(2, "0")}/{String(totalSteps).padStart(2, "0")}
              </span>
            </div>

            {/* register-step-heading */}
            <h1 className="register-step-heading mb-1 text-2xl md:text-3xl font-semibold text-black">
              {stepLabel.title}
            </h1>
            <p className="register-step-subtitle mb-6 text-sm text-neutral-4">{stepLabel.subtitle}</p>

            {/* ── STEP 1: account-type-step ── */}
            {currentStep === 1 && (
              <AccountTypeStep
                accountType={accountType}
                onSelect={setAccountType}
                onNext={handleNext}
              />
            )}

            {/* ── STEP 2: about-you-step ── */}
            {currentStep === 2 && accountType === 'seller' && (
              <AboutYouStep
                fullName={form.fullName}
                email={form.email}
                phone={form.phone}
                onChange={(field, value) => updateField(field, value)}
                onNext={handleNext}
              />
            )}

            {/* ── STEP 2: about-you-step (dealer) ── */}
            {currentStep === 2 && accountType === 'dealer' && (
              <AboutYouStep
                fullName={form.fullName}
                email={form.email}
                phone={form.phone}
                onChange={(field, value) => updateField(field, value)}
                onNext={handleNext}
              />
            )}

            {/* ── STEP 3: password-step ── */}
            {currentStep === 3 && accountType === 'seller' && (
              <PasswordStep
                password={form.password}
                confirmPassword={form.confirmPassword}
                onChange={(field, value) => updateField(field, value)}
                onNext={handleNext}
              />
            )}

            {/* ── STEP 3: password-step (dealer only) ── */}
            {currentStep === 3 && accountType === 'dealer' && (
              <PasswordStep
                password={form.password}
                confirmPassword={form.confirmPassword}
                onChange={(field, value) => updateField(field, value)}
                onNext={handleNext}
              />
            )}

            {/* ── STEP 4: dealer-address-step (dealer only) ── */}
            {currentStep === 4 && accountType === 'dealer' && (
              <DealerAddressStep
                businessName={form.businessName}
                businessAddress={form.businessAddress}
                addressPlaceId={form.addressPlaceId}
                addressLatitude={form.addressLatitude}
                addressLongitude={form.addressLongitude}
                city={form.city}
                documents={form.documents}
                onChange={(field, value) => updateField(field, value)}
                onDocumentsChange={(files) => updateField('documents', files)}
                onNext={handleNext}
              />
            )}

            {/* ── STEP 4: postal-code-step (seller only) ── */}
            {currentStep === 4 && accountType === "seller" && (
              <PostalCodeStep
                postalCode={form.postalCode}
                onChange={(field, value) => updateField(field, value)}
                onNext={handleNext}
              />
            )}

            {/* ── STEP 5: confirmation-step (seller only) ── */}
            {currentStep === 5 && accountType === "seller" && (
              <ConfirmationStep
                fullName={form.fullName}
                email={form.email}
                phone={form.phone}
                password={form.password}
                postalCode={form.postalCode}
                postalArea={form.postalArea}
              />
            )}

            {/* ── STEP 5: dealer-review-step (dealer only) ── */}
            {currentStep === 5 && accountType === 'dealer' && (
              <DealerReviewStep
                fullName={form.fullName}
                businessName={form.businessName}
                email={form.email}
                phone={form.phone}
                password={form.password}
                city={form.city}
                businessAddress={form.businessAddress}
                addressPlaceId={form.addressPlaceId}
                addressLatitude={form.addressLatitude}
                addressLongitude={form.addressLongitude}
                documents={form.documents}
              />
            )}

            {/* register-signin-link */}
            <div className="register-signin-link mt-6 flex items-center justify-center gap-2 text-sm">
              <span className="text-neutral-4">Already have an account?</span>
              <Link href="/signin" className="font-medium text-primary hover:underline">
                Sign In
              </Link>
            </div>

          </div>
        </div>
      </div>
      {/* ── /REGISTER RIGHT PANEL ── */}

    </div>
  );
}
