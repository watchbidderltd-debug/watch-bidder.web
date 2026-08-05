'use client';

import Link from 'next/link';
import { MessageSquare } from 'lucide-react';
import DealerReliabilityBadge from '@/components/dealer/DealerReliabilityBadge';
import DealerReviewRow from '@/components/dealer/DealerReviewRow';
import DealerStars from '@/components/dealer/DealerStars';
import useDealerListingReviews from '@/components/dealer/useDealerListingReviews';

/**
 * The social proof module (slot 10) on a dealer-owned listing: the owning
 * dealer's rating summary and their most recent written reviews, so a dealer can
 * weigh up a counterparty without leaving the listing. The rest of the history
 * is one click away on the profile.
 *
 * A second presentation of what the dealer profile already shows — same
 * endpoint family, same gate, same DealerReviewRow — so the two cannot describe
 * the same review differently. Removed reviews are excluded by the query, not
 * here.
 *
 * Mount it on dealer-owned listings only, never on a seller-facing surface — a
 * seller-owned auction has no owner identity to show and bidding on it stays
 * blind. The viewer's own listing DOES get it, so the page reads the same for
 * the dealer who owns it as for the dealer weighing it up.
 *
 * Read-only on every surface, including the owner's own listing: replying to a
 * review and reporting one as unfair belong on the profile, next to the full
 * history, which the "See all N reviews" link goes to.
 */
export default function DealerListingReviews({
  dealerId,
  dealerName,
}: {
  dealerId: string;
  dealerName: string;
}) {
  const { data, loading } = useDealerListingReviews(dealerId);

  // Nothing while loading, and nothing for good if the call failed. No spinner:
  // this sits at the foot of the page, and a card that flashes empty there is
  // worse than one that simply appears once it has something to say — the same
  // call the trust strip in DealerIdentityBlock makes. Returning null emits no
  // DOM node, so the layout's `space-y-6` leaves no gap either.
  if (loading || !data) return null;

  const { starRating, reliability, reviews } = data;

  return (
    <section className="bg-white border border-neutral-8 rounded-xl p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-base font-semibold text-black">Dealer reviews</h2>
        {/* Omitted when there are none: "See all 0 reviews" is a dead end, and
            the identity block above already routes to this dealer's profile. */}
        {reviews.length > 0 && (
          <Link
            href={`/dealer/directory/${dealerId}`}
            className="text-xs font-semibold text-primary hover:underline shrink-0"
          >
            See all {starRating.count} review
            {starRating.count === 1 ? '' : 's'}
          </Link>
        )}
      </div>

      {reviews.length === 0 ? (
        <div className="text-center py-8">
          <div className="w-12 h-12 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-3">
            <MessageSquare className="w-6 h-6 text-neutral-5" />
          </div>
          <p className="text-sm font-semibold text-neutral-4">No reviews yet</p>
          <p className="text-xs text-neutral-5 mt-1">
            Reviews from completed deals will appear here.
          </p>
        </div>
      ) : (
        <>
          {/* Same numbers as the identity block at the top of the page, at full
              weight rather than its compact sizes — this is the section a dealer
              scrolled down for. `average` is only null when there are no
              reviews, which this branch has already ruled out; a `?? 0` fallback
              would print a false 0.0 rather than nothing. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mb-4 pb-4 border-b border-neutral-8">
            <DealerStars value={starRating.average ?? 0} />
            <span className="text-sm font-bold text-black tabular-nums">
              {starRating.average?.toFixed(1)}
              <span className="font-normal text-neutral-5"> / 5</span>
            </span>
            <span className="text-xs text-neutral-5">
              {starRating.count} review{starRating.count === 1 ? '' : 's'}
            </span>
            <div className="ml-auto">
              <DealerReliabilityBadge reliability={reliability} size="sm" />
            </div>
          </div>

          <ul className="divide-y divide-neutral-8">
            {reviews.map((r) => (
              <DealerReviewRow
                key={r.id}
                review={r}
                dealerName={dealerName}
                reviewerHrefBase="/dealer/directory"
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
