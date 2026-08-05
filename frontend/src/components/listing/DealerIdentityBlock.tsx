'use client';

import Link from 'next/link';
import { MapPin, Package, Store } from 'lucide-react';
import Avatar from '@/components/ui/Avatar';
import DealerEstablishedBadge from '@/components/dealer/DealerEstablishedBadge';
import DealerReliabilityBadge from '@/components/dealer/DealerReliabilityBadge';
import DealerStars from '@/components/dealer/DealerStars';
import useDealerReputation from '@/components/dealer/useDealerReputation';
import MessageDealerButton from '@/components/messages/MessageDealerButton';
import useOpenConversation from '@/components/messages/useOpenConversation';
import { storefrontHref } from '@/lib/inventory';
import type { ListingRef } from '@/lib/listing-ref';

/**
 * Module 4 of the listing stack: who owns this listing, whether they can be
 * trusted, and how to reach them. Shared by the dealer inventory and dealer
 * auction pages so the two surfaces cannot drift.
 *
 * Name, location and the avatar fallback come from props and render with the
 * page. The trust row — rating, reliability, Established — arrives a beat later
 * from useDealerReputation, so the listing itself stays as fast as it was
 * before this block carried reputation at all.
 *
 * The card is one big button (opens the quick-view) plus an action row beneath
 * it. The two are SIBLINGS, never nested: two interactive elements inside one
 * another is invalid markup and breaks keyboard and screen-reader navigation.
 * Tapping the avatar, name, location, stars or badges all open the quick-view;
 * the row below is where anything that navigates or mutates lives.
 *
 * The row is a row, not two controls tucked into the card's corners. In the
 * flow beside the name they eat ~70px of a card that is only 380px wide in the
 * desktop sidebar and ~343px on a phone, which pushes the trust row onto three
 * wrapped lines. Below it they cost height instead of width, so the trust row
 * keeps the full card and stays on one line.
 *
 * On the viewer's own listing the row goes entirely: you cannot message
 * yourself, and your own stock is not "other items" — which leaves nothing in
 * the row worth a bordered strip under the card.
 */
export default function DealerIdentityBlock({
  dealerId,
  dealerName,
  dealerLocation,
  listingRef,
  isOwn = false,
  onOpenProfile,
}: {
  dealerId: string;
  dealerName: string;
  dealerLocation?: string | null;
  /** The item being viewed, carried into the conversation the dealer opens and
      into the storefront link so it has somewhere to send them back to. */
  listingRef: ListingRef;
  /** Viewer owns this listing — drops the action row. */
  isOwn?: boolean;
  onOpenProfile: () => void;
}) {
  const reputation = useDealerReputation(dealerId);
  const conversation = useOpenConversation(dealerId, listingRef);

  return (
    <div className="bg-white border border-neutral-8 rounded-xl">
      <button
        type="button"
        onClick={onOpenProfile}
        aria-haspopup="dialog"
        title={`View ${dealerName}'s details`}
        // Without the action row beneath it this button is the card's last
        // child, so square bottom corners would show past the parent's radius
        // the moment it is hovered.
        className={`w-full px-4 py-3 text-left ${isOwn ? 'rounded-xl' : 'rounded-t-xl'} hover:bg-neutral-9 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors`}
      >
        <div className="flex items-start gap-3">
          <Avatar
            src={reputation?.dealerImage}
            name={dealerName}
            className="w-9 h-9 rounded-full bg-primary/10"
            fallback={<Store className="w-4 h-4 text-primary" />}
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-black truncate">
              {dealerName}
            </p>
            {dealerLocation && (
              <p className="text-xs text-neutral-4 flex items-center gap-1">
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

      {!isOwn && (
        <div className="flex items-center gap-3 px-4 py-2.5 border-t border-neutral-8">
          <MessageDealerButton {...conversation} variant="inline" />
          <Link
            href={storefrontHref(dealerId, listingRef)}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-neutral-7 px-2.5 py-1.5 text-xs font-semibold text-neutral-3 hover:bg-neutral-9 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors"
          >
            <Package size={13} className="shrink-0" />
            See other items
            {/* The dealer's whole available stock, so this number and the grid
                it opens always agree — it counts the item being viewed, which
                is why "other" is the label's job and not the count's. Absent
                until reputation lands, and absent for good if it fails: a
                missing count rendered as "(0)" reads as an empty storefront. */}
            {reputation && (
              <span className="text-neutral-5 tabular-nums">
                ({reputation.stockCount})
              </span>
            )}
          </Link>
        </div>
      )}

      {conversation.error && (
        <p className="px-4 pb-2.5 text-xs text-error">{conversation.error}</p>
      )}
    </div>
  );
}
