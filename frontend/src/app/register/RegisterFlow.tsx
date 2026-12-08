'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useSession, signUp } from '@/lib/auth-client';
import AccountTypeStep from './steps/AccountTypeStep';
import AboutYouStep from './steps/AboutYouStep';
import PasswordStep from './steps/PasswordStep';
import PostalCodeStep from './steps/PostalCodeStep';
import SellerReviewStep from './steps/SellerReviewStep';
import DealerAddressStep, {
  type DealerAddressValues,
} from './steps/DealerAddressStep';
import DealerReviewStep from './steps/DealerReviewStep';
import type { AboutYouValues, PasswordValues } from '@/lib/validations/register';
import type { SocialLinks } from '@/lib/social';
import {
  initOnboarding,
  completeSellerStep4,
  completeDealerStep4,
  getDealerApplicationSummary,
} from './actions';

type AccountType = 'seller' | 'dealer' | '';

const SELLER_STEPS = [
  { title: 'Account Type', subtitle: "Choose how you'd like to use Watch Bidder" },
  { title: 'About You', subtitle: 'Your name and contact details' },
  { title: 'Set Password', subtitle: 'Secure your account' },
  { title: 'Your Location', subtitle: 'Help us connect you with nearby dealers' },
  { title: 'Confirmation', subtitle: 'Review and complete registration' },
];

const DEALER_STEPS = [
  { title: 'Account Type', subtitle: "Choose how you'd like to use Watch Bidder" },
  { title: 'About You', subtitle: 'Your name and contact details' },
  { title: 'Set Password', subtitle: 'Secure your account' },
  { title: 'Business Details', subtitle: 'Verify your dealership' },
  { title: 'Confirmation', subtitle: 'Review and submit your application' },
];

interface FormState {
  fullName: string;
  email: string;
  phone: string;
  postalCode: string;
  postalArea: string;
  businessName: string;
  businessAddress: string;
  addressPlaceId: string;
  addressLatitude: string;
  addressLongitude: string;
  city: string;
  socialLinks: SocialLinks;
}

interface RegisterFlowProps {
  initialRole?: AccountType;
  // Landing funnel handoff — threaded down to SellerReviewStep.
  handle?: string;
}

export default function RegisterFlow({ initialRole = '', handle }: RegisterFlowProps) {
  const router = useRouter();
  const { data: session, isPending: sessionLoading } = useSession();

  // A handle only ever arrives via the seller funnel's send-to-auction action
  // — the visitor already chose their path there, so the role-selection step
  // is skipped and the step indicator reflects the shorter, 4-step flow.
  const skipRoleStep = Boolean(handle);

  const [resumeReady, setResumeReady] = useState(false);
  const [currentStep, setCurrentStep] = useState(skipRoleStep ? 2 : 1);
  const [accountType, setAccountType] = useState<AccountType>(initialRole);
  const [form, setForm] = useState<FormState>({
    fullName: '',
    email: '',
    phone: '',
    postalCode: '',
    postalArea: '',
    businessName: '',
    businessAddress: '',
    addressPlaceId: '',
    addressLatitude: '',
    addressLongitude: '',
    city: '',
    socialLinks: {},
  });

  // processing overlay shown during async operations (account creation, DB saves)
  const [processing, setProcessing] = useState(false);
  const [processingMessage, setProcessingMessage] = useState('');
  // banner error shown above the current step
  const [stepError, setStepError] = useState('');
  // error props threaded into PasswordStep only (needs to stay on same step)
  const [passwordError, setPasswordError] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);

  // ── Resume detection ──────────────────────────────────────────────────────
  useEffect(() => {
    if (sessionLoading) return;

    const restoreRegistrationState = async () => {
      if (!session?.user) return;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const regStep = (session.user as any).registrationStep as string | null;

      if (!regStep) {
        // Already fully registered — redirect to appropriate dashboard.
        // A seller arriving with a funnel handle already has an account, so
        // send them straight to their pre-filled listing instead of losing
        // the draft at the dashboard.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const role = (session.user as any).role as string | undefined;
        if (role === 'seller') {
          router.push(handle ? `/seller/listings/new?handle=${handle}` : '/seller/dashboard');
        } else if (role === 'dealer') router.push('/dealer/dashboard');
        else if (role === 'dealer_pending') router.push('/register/pending-approval');
        return;
      }

      const [type, stepStr] = regStep.split('_');
      const step = parseInt(stepStr, 10);

      setAccountType(type as AccountType);
      setCurrentStep(step);

      // Restore what we know from session
      setForm((prev) => ({
        ...prev,
        fullName: session.user.name ?? '',
        email: session.user.email ?? '',
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        phone: (session.user as any).phone ?? '',
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        postalCode: (session.user as any).postalCode ?? '',
      }));

      // Dealer resuming at step 5: fetch dealer application summary
      if (type === 'dealer' && step === 5) {
        const data = await getDealerApplicationSummary();
        if (data) {
          setForm((prev) => ({
            ...prev,
            businessName: data.businessName,
            businessAddress: data.addressFormatted,
            city: data.city,
          }));
        }
      }
    };

    void restoreRegistrationState().finally(() => {
      setResumeReady(true);
    });
  }, [session, sessionLoading, router, handle]);

  const steps = accountType === 'dealer' ? DEALER_STEPS : SELLER_STEPS;
  const stepLabel = steps[currentStep - 1];

  // The visible step indicator (dots, counter, progress bar) drops the hidden
  // role step when skipRoleStep is set; `currentStep` itself keeps its normal
  // 1-5 meaning so the step-rendering logic below doesn't need to change.
  const visibleSteps = skipRoleStep ? steps.slice(1) : steps;
  const displayTotalSteps = visibleSteps.length;
  const displayCurrentStep = skipRoleStep ? currentStep - 1 : currentStep;
  const firstStep = skipRoleStep ? 2 : 1;

  const next = () => setCurrentStep((s) => s + 1);

  const handleBack = () => {
    if (currentStep > firstStep) setCurrentStep((s) => s - 1);
  };

  // ── Step 2: About You ─────────────────────────────────────────────────────
  const handleAboutYouComplete = (values: AboutYouValues) => {
    setForm((prev) => ({ ...prev, ...values }));
    next();
  };

  // ── Step 3: Password → create account ────────────────────────────────────
  const handlePasswordComplete = async (values: PasswordValues) => {
    setPasswordLoading(true);
    setPasswordError('');

    const result = await signUp.email({
      email: form.email,
      password: values.password,
      name: form.fullName,
      phone: form.phone,
    });

    if (result.error) {
      setPasswordLoading(false);
      setPasswordError(
        result.error.message ?? 'Account creation failed. Please try again.',
      );
      return;
    }

    // Persist phone + mark onboarding step in DB
    const init = await initOnboarding(
      accountType as 'seller' | 'dealer',
      form.phone,
    );

    if (!init.success) {
      setPasswordLoading(false);
      setPasswordError(init.error ?? 'Setup failed. Please try again.');
      return;
    }

    setPasswordLoading(false);
    next();
  };

  // ── Step 4 (seller): Postal code → save to DB ────────────────────────────
  const handlePostalCodeComplete = async (postalCode: string) => {
    setProcessing(true);
    setProcessingMessage('Saving your location…');
    setStepError('');

    const result = await completeSellerStep4(postalCode);

    setProcessing(false);
    if (!result.success) {
      setStepError(result.error ?? 'Failed to save location. Please try again.');
      return;
    }

    setForm((prev) => ({ ...prev, postalCode }));
    next();
  };

  // ── Step 4 (dealer): submit business details (docs already uploaded) ─────
  const handleDealerAddressComplete = async (values: DealerAddressValues) => {
    setProcessing(true);
    setProcessingMessage('Saving business details…');
    setStepError('');

    const result = await completeDealerStep4({
      businessName: values.businessName,
      city: values.city,
      addressFormatted: values.businessAddress,
      addressPlaceId: values.addressPlaceId,
      addressLatitude: Number(values.addressLatitude),
      addressLongitude: Number(values.addressLongitude),
      socialLinks: values.socialLinks,
    });

    setProcessing(false);
    if (!result.success) {
      setStepError(result.error ?? 'Failed to save business details. Please try again.');
      return;
    }

    setForm((prev) => ({ ...prev, ...values }));
    next();
  };

  // ── Loading while session check runs ─────────────────────────────────────
  if (sessionLoading || !resumeReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    // register-layout: two-column split (decorative left + form right)
    <div className="register-layout flex flex-col md:flex-row min-h-screen font-montserrat">

      {/* ── REGISTER LEFT PANEL ── decorative dark side */}
      <div
        className="register-left-panel relative hidden md:flex w-[48%] shrink-0 flex-col items-center justify-center overflow-hidden"
        style={{ backgroundColor: '#111023' }}
      >
        {/* register-left-panel__grid-overlay: diagonal repeating lines */}
        <div
          className="register-left-panel__grid-overlay pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(135deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 40px)',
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
            {visibleSteps.map((_, i) => (
              <span
                key={i}
                className={`h-2 rounded-full transition-all duration-300 ${
                  i < displayCurrentStep ? 'w-6 bg-primary' : 'w-2 bg-white/30'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
      {/* ── /REGISTER LEFT PANEL ── */}

      {/* ── REGISTER RIGHT PANEL ── form side */}
      <div className="register-right-panel relative flex flex-1 flex-col bg-white">

        {/* register-progress-bar: fills as user advances through steps */}
        <div className="register-progress-bar h-1.5 w-full bg-neutral-8">
          <div
            className="register-progress-bar__fill h-full rounded-r-full bg-primary transition-all duration-500"
            style={{ width: `${(displayCurrentStep / displayTotalSteps) * 100}%` }}
          />
        </div>

        {/* Processing overlay — covers right panel during async DB/upload operations */}
        {processing && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-white/90">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-neutral-4">{processingMessage}</p>
          </div>
        )}

        {/* register-form-container: centers the form card */}
        <div className="register-form-container flex flex-1 items-center justify-center px-6 py-8 md:px-8 md:py-0">
          <div className="register-form-card w-full max-w-110">

            {/* register-step-nav: back button + step counter */}
            <div className="register-step-nav mb-6 flex items-center justify-between">
              <button
                onClick={handleBack}
                className={`flex items-center gap-1 text-sm font-medium text-neutral-3 hover:text-black transition-colors ${
                  currentStep === firstStep || currentStep > 3 ? 'invisible' : ''
                }`}
              >
                <ArrowLeft size={16} /> Back
              </button>

              {/* register-step-nav__dots: visible on mobile only */}
              <div className="register-step-nav__dots flex items-center gap-1.5 md:hidden">
                {visibleSteps.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      i < displayCurrentStep ? 'w-5 bg-primary' : 'w-1.5 bg-neutral-7'
                    }`}
                  />
                ))}
              </div>

              <span className="register-step-nav__counter hidden md:block text-xs font-semibold tracking-widest text-neutral-5 uppercase">
                Step {String(displayCurrentStep).padStart(2, '0')}/{String(displayTotalSteps).padStart(2, '0')}
              </span>
            </div>

            {/* register-step-heading */}
            <h1 className="register-step-heading mb-1 text-2xl md:text-3xl font-semibold text-black">
              {stepLabel.title}
            </h1>
            <p className="register-step-subtitle mb-6 text-sm text-neutral-4">
              {stepLabel.subtitle}
            </p>

            {/* Step error banner */}
            {stepError && (
              <div className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
                <span>{stepError}</span>
                <button
                  onClick={() => setStepError('')}
                  className="shrink-0 font-medium hover:opacity-70"
                >
                  ✕
                </button>
              </div>
            )}

            {/* ── STEP 1: account-type-step ── */}
            {currentStep === 1 && (
              <AccountTypeStep
                accountType={accountType}
                onSelect={setAccountType}
                onNext={next}
              />
            )}

            {/* ── STEP 2: about-you-step ── */}
            {currentStep === 2 && (
              <AboutYouStep
                defaultValues={{
                  fullName: form.fullName,
                  email: form.email,
                  phone: form.phone,
                }}
                onComplete={handleAboutYouComplete}
              />
            )}

            {/* ── STEP 3: password-step → creates account ── */}
            {currentStep === 3 && (
              <PasswordStep
                loading={passwordLoading}
                serverError={passwordError}
                onComplete={handlePasswordComplete}
              />
            )}

            {/* ── STEP 4: postal-code-step (seller only) ── */}
            {currentStep === 4 && accountType === 'seller' && (
              <PostalCodeStep
                defaultValue={form.postalCode}
                onComplete={handlePostalCodeComplete}
              />
            )}

            {/* ── STEP 4: dealer-address-step (dealer only) ── */}
            {currentStep === 4 && accountType === 'dealer' && (
              <DealerAddressStep
                defaultValues={{
                  businessName: form.businessName,
                  businessAddress: form.businessAddress,
                  addressPlaceId: form.addressPlaceId,
                  addressLatitude: form.addressLatitude,
                  addressLongitude: form.addressLongitude,
                  city: form.city,
                  socialLinks: form.socialLinks,
                }}
                onComplete={handleDealerAddressComplete}
              />
            )}

            {/* ── STEP 5: seller-review-step ── */}
            {currentStep === 5 && accountType === 'seller' && (
              <SellerReviewStep
                fullName={form.fullName}
                email={form.email}
                phone={form.phone}
                postalCode={form.postalCode}
                handle={handle}
              />
            )}

            {/* ── STEP 5: dealer-review-step ── */}
            {currentStep === 5 && accountType === 'dealer' && (
              <DealerReviewStep
                fullName={form.fullName}
                email={form.email}
                phone={form.phone}
                businessName={form.businessName}
                businessAddress={form.businessAddress}
                city={form.city}
              />
            )}

            {/* register-signin-link */}
            <div className="register-signin-link mt-6 flex items-center justify-center gap-2 text-sm">
              <span className="text-neutral-4">Already have an account?</span>
              <Link
                href={
                  handle
                    ? `/signin?next=${encodeURIComponent(`/seller/listings/new?handle=${handle}`)}`
                    : '/signin'
                }
                className="font-medium text-primary hover:underline"
              >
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
