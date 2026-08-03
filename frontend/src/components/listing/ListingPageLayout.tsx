import React from 'react';

/**
 * Shared container for the three listing detail surfaces:
 *   /dealer/inventory/[id], /dealer/auctions/[id], /seller/listings/[id]
 *
 * Owns ONLY the container, the module order and the spacing between modules.
 * Modules themselves are supplied by the calling page and rendered verbatim —
 * this component never inspects or styles their internals.
 *
 * SLOT CONTRACT: pass a rendered element, or null / undefined / false to omit.
 * Never pass an always-rendered wrapper such as
 *   <div className="space-y-6">{maybeA}{maybeB}</div>
 * — that is a real DOM node, so `space-y-*` still emits a gap for it. When a
 * surface needs two blocks in one slot, gate the wrapper too:
 *   a || b ? <div className="space-y-6">{a}{b}</div> : null
 *
 * The surrounding <main> (DealerLayoutClient / SellerLayoutClient) already
 * supplies max-width, centring and horizontal padding. Do not add mx-auto,
 * max-w-*, px-*, bg-* or min-h-* here.
 *
 * Full-bleed horizontal scrollers (for the later discovery ticket) work inside
 * this layout using the existing idiom from dealer/dashboard/page.tsx:
 *   flex gap-4 overflow-x-auto pb-2 snap-x -mx-4 px-4 md:mx-0 md:px-0
 */
export interface ListingPageLayoutProps {
  /** Back affordance. Not one of the ten modules — sits above the stack. */
  back?: React.ReactNode;
  /** Page-level banners (paused / sold / ended / closed). Above the stack. */
  notices?: React.ReactNode;

  // ── The ten modules, in the order the ticket fixes ──
  /** 1 */ gallery?: React.ReactNode;
  /** 2 */ badges?: React.ReactNode;
  /** 3 */ title?: React.ReactNode;
  /** 4 */ dealerIdentity?: React.ReactNode;
  /** 5 */ price?: React.ReactNode;
  /** 6 */ primaryActions?: React.ReactNode;
  /** 7 */ itemSpecifics?: React.ReactNode;
  /** 8 */ description?: React.ReactNode;
  /** 9 */ discovery?: React.ReactNode;
  /** 10 */ socialProof?: React.ReactNode;

  /**
   * Mobile-only action bar, fixed to the bottom of the viewport below `lg`.
   * When present the body gets bottom padding so the bar never covers content.
   */
  stickyActions?: React.ReactNode;
}

export default function ListingPageLayout({
  back,
  notices,
  gallery,
  badges,
  title,
  dealerIdentity,
  price,
  primaryActions,
  itemSpecifics,
  description,
  discovery,
  socialProof,
  stickyActions,
}: ListingPageLayoutProps) {
  // Modules 2–6 travel together: at `lg` they form the column beside the
  // gallery. DOM order never changes — only where the group boundary sits.
  // Gate both the group and the split so an omitted gallery or an empty group
  // never leaves a stray gap or an empty grid track.
  const hasInfo = Boolean(
    badges || title || dealerIdentity || price || primaryActions,
  );
  const hasHero = Boolean(gallery) || hasInfo;
  const split = Boolean(gallery) && hasInfo;

  return (
    <>
      <div className={`space-y-6 ${stickyActions ? 'pb-20 lg:pb-0' : ''}`}>
        {back}
        {notices}

        {hasHero && (
          <div
            className={
              split
                ? 'grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px] lg:items-start lg:gap-8'
                : 'space-y-6'
            }
          >
            {gallery && <div className="min-w-0">{gallery}</div>}
            {hasInfo && (
              <div
                className={`min-w-0 space-y-6${
                  split ? ' lg:sticky lg:top-6' : ''
                }`}
              >
                {badges}
                {title}
                {dealerIdentity}
                {price}
                {primaryActions}
              </div>
            )}
          </div>
        )}

        {itemSpecifics}
        {description}
        {discovery}
        {socialProof}
      </div>

      {stickyActions && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-neutral-8 px-4 py-3">
          {stickyActions}
        </div>
      )}
    </>
  );
}
