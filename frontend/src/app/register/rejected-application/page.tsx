import { AlertCircle, Mail, ShieldX } from 'lucide-react';

export const metadata = {
  title: 'Application Not Approved - Luvore',
};

export default function RejectedApplicationPage() {
  return (
    <div className="flex min-h-screen flex-col md:flex-row font-montserrat">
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
            <ShieldX className="h-10 w-10 text-error" />
          </div>
          <h2 className="mb-4 text-[28px] font-semibold leading-tight text-white">
            Dealer account not active
          </h2>
          <p className="text-base text-white/60">
            Your dealer application was not approved and access has not been
            activated.
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center bg-white px-6 py-12 md:px-8">
        <div className="w-full max-w-110">
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-error/10 md:hidden">
            <AlertCircle className="h-6 w-6 text-error" />
          </div>

          <h1 className="mb-2 text-2xl font-semibold text-black md:text-3xl">
            Application not approved
          </h1>
          <p className="mb-6 text-sm leading-relaxed text-neutral-4">
            This account is not active. For MVP, reapplication is not available.
            Please contact support if you believe this decision is an error.
          </p>

          <div className="mb-6 rounded-xl border border-neutral-7 bg-neutral-9 p-5">
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p className="text-sm text-neutral-2">
                Contact support at{' '}
                <a
                  href="mailto:support@luvore.com"
                  className="font-medium text-primary hover:underline"
                >
                  support@luvore.com
                </a>{' '}
                for assistance.
              </p>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
