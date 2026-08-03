'use client';

import Link from 'next/link';
import { MapPin, Store } from 'lucide-react';
import Avatar from '@/components/ui/Avatar';
import DealerEstablishedBadge from '@/components/dealer/DealerEstablishedBadge';
import DealerReliabilityBadge from '@/components/dealer/DealerReliabilityBadge';
import DealerStars from '@/components/dealer/DealerStars';
import useDealerReputation from '@/components/dealer/useDealerReputation';

/**
 * Module 4 of the listing stack: who owns this listing, and whether they can be
 * trusted. Shared by the dealer inventory and dealer auction pages so the two
 * surfaces cannot drift.
 *
 * Name, location and the avatar fallback come from props and render with the
 * page. The trust row — rating, reliability, Established — arrives a beat later
 * from useDealerReputation, so the listing itself stays as fast as it was
 * before this block carried reputation at all.
 *
 * The name area and the storefront link are SIBLINGS, never nested: two
 * interactive elements inside one another is invalid markup and breaks keyboard
 * and screen-reader navigation. Everything except "View stock" lives inside the
 * button, so tapping the avatar, name, location, stars or badges all open the
 * quick-view; "View stock" is the one part that still navigates.
 *
 * "View stock" is positioned out of the flex flow on purpose. In the flow it
 * eats ~70px of a card that is only 380px wide in the desktop sidebar and
 * ~343px on a phone, which pushes the trust row onto three wrapped lines. Out
 * of flow the row keeps the full card width and stays one line.
 */
export default function DealerIdentityBlock({
  dealerId,
  dealerName,
  dealerLocation,
  storefrontHref,
  onOpenProfile,
}: {
  dealerId: string;
  dealerName: string;
  dealerLocation?: string | null;
  storefrontHref: string;
  onOpenProfile: () => void;
}) {
  const reputation = useDealerReputation(dealerId);

  return (
    <div className="relative bg-white border border-neutral-8 rounded-xl">
      <button
        type="button"
        onClick={onOpenProfile}
        aria-haspopup="dialog"
        title={`View ${dealerName}'s details`}
        className="w-full px-4 py-3 text-left rounded-xl hover:bg-neutral-9 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors"
      >
        <div className="flex items-start gap-3">
          <Avatar
            src={reputation?.dealerImage}
            name={dealerName}
            className="w-9 h-9 rounded-full bg-primary/10"
            fallback={<Store className="w-4 h-4 text-primary" />}
          />
          <div className="min-w-0 flex-1">
            {/* pr-20 keeps a long trading name clear of the absolute link. */}
            <p className="text-sm font-semibold text-black truncate pr-20">
              {dealerName}
            </p>
            {dealerLocation && (
              <p className="text-xs text-neutral-4 flex items-center gap-1 pr-20">
                <MapPin size={11} className="shrink-0" />
                {/* truncate has to sit on the text itself: on the flex parent
                    the ellipsis never renders, it just clips mid-word. */}
                <span className="truncate">{dealerLocation}</span>
              </p>
            )}
            {reputation &&
              (reputation.starRating.average !== null ? (
                <p className="mt-1 flex items-center gap-1">
                  <DealerStars value={reputation.starRating.average} size={11} />
                  <span className="text-[11px] text-neutral-5 tabular-nums">
                    {reputation.starRating.average.toFixed(1)} (
                    {reputation.starRating.count})
                  </span>
                </p>
              ) : (
                // Text only — no grey star strip. The quick-view can afford
                // five empty stars because "No reviews yet" sits directly
                // underneath them; on one horizontal line they read as a
                // one-star rating, which is the misleading negative state a
                // brand-new dealer must not be given.
                <p className="mt-1 text-[11px] text-neutral-4">No reviews yet</p>
              ))}
          </div>
        </div>
        {/* Full card width, not the avatar-indented column: at 375px the two
            pills need every pixel to stay on one line instead of stacking. */}
        {reputation && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {/* Self-guards to a "New dealer" pill when percent is null. */}
            <DealerReliabilityBadge
              reliability={reputation.reliability}
              size="sm"
            />
            {/* No self-guard — the caller has to gate this one. */}
            {reputation.established && <DealerEstablishedBadge size="sm" />}
          </div>
        )}
      </button>
      <Link
        href={storefrontHref}
        className="absolute top-3.5 right-4 text-xs font-semibold text-primary hover:underline"
      >
        View stock
      </Link>
    </div>
  );
}
