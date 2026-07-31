'use client';

import Link from 'next/link';
import { MapPin, Store } from 'lucide-react';

/**
 * Module 4 of the listing stack: who owns this listing.
 *
 * Shared by the dealer inventory and dealer auction pages so the two surfaces
 * cannot drift — and so the later ticket that enriches this block with rating,
 * reliability and the Established badge only has one file to change.
 *
 * The name area and the storefront link are SIBLINGS, never nested: two
 * interactive elements inside one another is invalid markup and breaks keyboard
 * and screen-reader navigation. Tapping the name opens the quick-view; "View
 * stock" is the one part that still navigates.
 */
export default function DealerIdentityBlock({
  dealerName,
  dealerLocation,
  storefrontHref,
  onOpenProfile,
}: {
  dealerName: string;
  dealerLocation?: string | null;
  storefrontHref: string;
  onOpenProfile: () => void;
}) {
  return (
    <div className="flex items-center gap-3 bg-white border border-neutral-8 rounded-xl px-4 py-3">
      <button
        type="button"
        onClick={onOpenProfile}
        aria-haspopup="dialog"
        title={`View ${dealerName}'s details`}
        className="flex items-center gap-3 min-w-0 flex-1 text-left rounded-lg hover:bg-neutral-9 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors"
      >
        <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <Store className="w-4 h-4 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-black truncate">
            {dealerName}
          </p>
          {dealerLocation && (
            <p className="text-xs text-neutral-4 flex items-center gap-1">
              <MapPin size={11} /> {dealerLocation}
            </p>
          )}
        </div>
      </button>
      <Link
        href={storefrontHref}
        className="text-xs font-semibold text-primary shrink-0 hover:underline"
      >
        View stock
      </Link>
    </div>
  );
}
