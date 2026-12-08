import Link from 'next/link';
import { Clock, Mail, ShieldCheck } from 'lucide-react';
import SignOutButton from './SignOutButton';

export const metadata = {
  title: 'Application Under Review - Watch Bidder',
};

export default function PendingApprovalPage() {
  return (
    <div className="flex min-h-screen flex-col md:flex-row font-montserrat">
      {/* Left decorative panel — matches register/signin POC layout */}
      <div
        className="relative hidden md:flex w-[48%] shrink-0 flex-col items-center justify-center overflow-hidden"
        style={{ backgroundColor: '#111023' }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(135deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 40px)',
          }}
        />
        <div className="relative z-10 flex flex-col items-center px-16 text-center">
          <div className="mb-10 flex h-24 w-24 items-center justify-center rounded-full border border-white/10 bg-white/5">
            <Clock className="h-10 w-10 text-primary" />
          </div>
          <h2 className="mb-4 text-[28px] font-semibold leading-tight text-white">
            Your application is being reviewed.
          </h2>
          <p className="text-base text-white/60">
            Our team verifies all dealer applications before granting access.
          </p>
        </div>
      </div>

      {/* Right content panel */}
      <div className="flex flex-1 flex-col items-center justify-center bg-white px-6 py-12 md:px-8">
        <div className="w-full max-w-110">

          {/* Mobile icon — hidden on desktop where left panel shows */}
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 md:hidden">
            <Clock className="h-6 w-6 text-primary" />
          </div>

          <h1 className="mb-2 text-2xl font-semibold text-black md:text-3xl">
            Application submitted
          </h1>
          <p className="mb-6 text-sm leading-relaxed text-neutral-4">
            Your dealer account is pending approval. You&apos;ll receive an email
            once our team has reviewed your application.
          </p>

          {/* Info box */}
          <div className="mb-6 rounded-xl border border-neutral-7 bg-neutral-9 p-5 space-y-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p className="text-sm text-neutral-2">
                Verification typically takes <span className="font-medium text-black">1–2 business days</span>.
                We review your submitted documents and business details.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p className="text-sm text-neutral-2">
                You will be notified by email when a decision has been made.
                Check your inbox and spam folder.
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <SignOutButton />
            <Link
              href="/"
              className="inline-flex flex-1 items-center justify-center rounded-lg border border-neutral-7 px-4 py-3 text-sm font-medium text-neutral-2 transition-colors hover:bg-neutral-9"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
