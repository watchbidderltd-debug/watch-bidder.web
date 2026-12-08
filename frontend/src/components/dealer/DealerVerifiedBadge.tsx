'use client';

import { BadgeCheck } from 'lucide-react';

// The "Verified dealer" badge: the owning dealer's application was approved by
// Luvore. Mirrors DealerEstablishedBadge's pill shape but uses the primary token
// rather than success, so the two stay distinguishable where they sit together
// in the dealer quick-view.
//
// Wording is deliberately about the DEALER, never the watch. Luvore does not
// authenticate items, and a badge that reads as an authenticity guarantee would
// be a claim the platform cannot stand behind. The title text stops at "approved
// dealer" and does not describe how approval works — that explainer is a
// separate ticket, blocked on the client stating what their process involves.
//
// There is no unverified counterpart. A dealer without an approved application
// gets no badge at all rather than a negative pill.
export default function DealerVerifiedBadge({
  size = 'md',
  onClick,
}: {
  size?: 'sm' | 'md';
  onClick?: () => void;
}) {
  const sm = size === 'sm';
  const className = `inline-flex items-center gap-1.5 rounded-full font-semibold bg-primary/10 text-primary ${
    sm ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
  }`;
  const title =
    'Verified dealer — an approved dealer on Watch Bidder. This refers to the dealer, not to authentication of the watch.';
  const content = (
    <>
      <BadgeCheck size={sm ? 13 : 15} className="shrink-0" />
      Verified dealer
    </>
  );

  // Only the detail pages pass onClick, where the badge opens the quick-view.
  // On a listing card the whole card is a link, so the badge stays a plain span
  // rather than nesting a second interactive element inside it.
  if (!onClick) {
    return (
      <span className={className} title={title}>
        {content}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      title={title}
      className={`${className} hover:bg-primary/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors`}
    >
      {content}
    </button>
  );
}
