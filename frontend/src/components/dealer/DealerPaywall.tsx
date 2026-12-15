import { CreditCard, AlertCircle } from 'lucide-react';
import PaywallActions from './PaywallActions';

interface Props {
  status: string | null;
  approvedAt: Date | null;
  priceGbp: number | null;
}

export default function DealerPaywall({ status, approvedAt, priceGbp }: Props) {
  const isPastDue = status === 'past_due';

  const approvedDateStr = approvedAt
    ? new Date(approvedAt).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null;

  return (
    <div className="flex min-h-screen flex-col md:flex-row font-montserrat">
      {/* Left decorative panel */}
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
            {isPastDue ? (
              <AlertCircle className="h-10 w-10 text-primary" />
            ) : (
              <CreditCard className="h-10 w-10 text-primary" />
            )}
          </div>
          <h2 className="mb-4 text-[28px] font-semibold leading-tight text-white">
            {isPastDue
              ? 'Your payment needs attention.'
              : 'Unlock full dealer access.'}
          </h2>
          <p className="text-base text-white/60">
            {isPastDue
              ? 'Update your payment method to restore access to the platform.'
              : `A monthly subscription gives you access to all auctions, bidding, and dealer tools.`}
          </p>
        </div>
      </div>

      {/* Right content panel */}
      <div className="flex flex-1 flex-col items-center justify-center bg-white px-6 py-12 md:px-8">
        <div className="w-full max-w-110">

          {/* Logo */}
          <div className="mb-8 flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/shield-light.svg" alt="" className="h-7 w-auto" />
            <span className="text-[20px] font-extrabold tracking-tight text-black">
              WATCH BIDDER
            </span>
          </div>

          {/* Mobile icon */}
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 md:hidden">
            {isPastDue ? (
              <AlertCircle className="h-6 w-6 text-primary" />
            ) : (
              <CreditCard className="h-6 w-6 text-primary" />
            )}
          </div>

          <h1 className="mb-2 text-2xl font-semibold text-black md:text-3xl">
            Subscribe to access the platform
          </h1>

          {isPastDue ? (
            <p className="mb-6 text-sm leading-relaxed text-neutral-4">
              We couldn&apos;t process your subscription payment. Update your
              payment method via the billing portal to restore access.
            </p>
          ) : (
            <p className="mb-6 text-sm leading-relaxed text-neutral-4">
              Your dealer account has been approved.{' '}
              {priceGbp != null ? (
                <>
                  Subscribe for{' '}
                  <span className="font-medium text-black">
                    £{priceGbp} / month
                  </span>{' '}
                  to
                </>
              ) : (
                'Subscribe to'
              )}{' '}
              access auctions, place bids, and use all dealer tools.
            </p>
          )}

          <PaywallActions
            mode={isPastDue ? 'portal' : 'subscribe'}
            label={
              isPastDue
                ? 'Update payment method'
                : status === 'cancelled'
                  ? `Resubscribe${priceGbp != null ? ` — £${priceGbp} / month` : ''}`
                  : `Subscribe${priceGbp != null ? ` — £${priceGbp} / month` : ''}`
            }
          />

          {approvedDateStr && (
            <p className="mt-6 text-xs text-neutral-5">
              Approved on {approvedDateStr}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
