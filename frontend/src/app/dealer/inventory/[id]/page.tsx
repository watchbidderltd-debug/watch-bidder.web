'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Package,
  Pencil,
  Handshake,
  Heart,
  Lock,
  PackageX,
  Tag,
} from 'lucide-react';
import api from '@/lib/api';
import FavouriteButton from '@/components/inventory/FavouriteButton';
import useFavourite from '@/components/inventory/useFavourite';
import MakeOfferModal from '@/components/inventory/MakeOfferModal';
import BuyNowModal from '@/components/inventory/BuyNowModal';
import SimilarItems from '@/components/inventory/SimilarItems';
import DealerProfileSheet from '@/components/dealer/DealerProfileSheet';
import DealerVerifiedBadge from '@/components/dealer/DealerVerifiedBadge';
import DealerIdentityBlock from '@/components/listing/DealerIdentityBlock';
import DealerListingReviews from '@/components/listing/DealerListingReviews';
import ItemSpecifics from '@/components/listing/ItemSpecifics';
import ListingInterestBadge from '@/components/listing/ListingInterestBadge';
import ListingActionGroup, {
  type ListingAction,
} from '@/components/listing/ListingActionGroup';
import ListingGallery from '@/components/listing/ListingGallery';
import ListingPageLayout from '@/components/listing/ListingPageLayout';
import {
  buyNowVisible,
  fmtGbp,
  offersOpen,
  wishlistAllowed,
  STATUS_META,
  type InventoryItemWithDealer,
  type UnavailableItem,
} from '@/lib/inventory';
import { listingRefLabel, type ListingRef } from '@/lib/listing-ref';

type Response = InventoryItemWithDealer | UnavailableItem;

function isUnavailable(r: Response): r is UnavailableItem {
  return 'unavailable' in r && r.unavailable;
}

export default function InventoryItemDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<Response | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [offerOpen, setOfferOpen] = useState(false);
  const [buyOpen, setBuyOpen] = useState(false);
  const [dealerOpen, setDealerOpen] = useState(false);
  // One hook drives the gallery heart and the action group's wishlist button,
  // so they never disagree. Seeded from the fetch, which lands after mount.
  const favourite = useFavourite(
    id,
    (data && !isUnavailable(data) && data.favourited) ?? false,
  );

  // Also re-run when the buy flow reports the item moved on underneath us, so
  // the action group stops offering a purchase that can no longer be honoured.
  const load = useCallback(
    () =>
      api
        .get<Response>(`/dealer/inventory/${id}`)
        .then(({ data }) => {
          setData(data);
          return data;
        })
        .catch(() => {
          setError('This item could not be found.');
          return null;
        }),
    [id],
  );

  useEffect(() => {
    load()
      .then((fetched) => {
        // Track the view for the dashboard "Recently viewed" row. Skip the
        // dealer's own items; fire-and-forget so it never affects the page.
        const isOwn =
          fetched != null && !isUnavailable(fetched) && fetched.isOwner === true;
        if (fetched && !isOwn) {
          api
            .post('/dealer/recent-views', {
              itemType: 'inventory',
              itemId: id,
            })
            .catch(() => {});
        }
      })
      .finally(() => setLoading(false));
  }, [id, load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
          <PackageX className="w-7 h-7 text-neutral-5" />
        </div>
        <p className="text-base font-semibold text-black mb-1">
          {error || 'Item not found'}
        </p>
        <button
          onClick={() => router.push('/dealer/inventory/browse')}
          className="mt-3 text-sm font-semibold text-primary hover:text-primary/80"
        >
          Back to browse
        </button>
      </div>
    );
  }

  // Hidden item viewed by another dealer. Reserved and sold items come back in
  // full and render below; hidden ones stop here, and the copy stays vague on
  // purpose — the dealer took it off the market and needn't explain that to
  // anyone holding the link.
  if (isUnavailable(data)) {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
          <PackageX className="w-7 h-7 text-neutral-5" />
        </div>
        <p className="text-base font-semibold text-black mb-1">
          This item is no longer available
        </p>
        <p className="text-sm text-neutral-4 mb-4">
          The dealer has taken it off the market.
        </p>
        <button
          onClick={() => router.push('/dealer/inventory/browse')}
          className="text-sm font-semibold text-primary hover:text-primary/80"
        >
          Browse other inventory
        </button>
      </div>
    );
  }

  const item = data;
  const meta = STATUS_META[item.status];

  // Reserved keeps the purchase and offer actions on screen but disabled, so
  // the listing reads as taken rather than quietly losing its controls. Sold
  // drops them entirely — there is nothing left to act on. Both hearts read the
  // same predicate, so the gallery overlay and the group cannot disagree.
  const canWishlist = item.isOwner !== true && wishlistAllowed(item.status);
  // What the backend will actually accept, from the mirrored helper.
  const buyEnabled = buyNowVisible(item);
  const offerEnabled = offersOpen(item);

  // Travels with the message action so the owning dealer knows which of their
  // items an enquiry is about — the conversation itself is per-dealer, not
  // per-listing, so the reference has to ride along.
  const listingRef: ListingRef = {
    kind: 'inventory',
    id: item.id,
    label: listingRefLabel(item.brand, item.model, item.reference),
  };

  const back = (
    <button
      onClick={() => router.back()}
      className="flex items-center gap-1.5 text-sm font-semibold text-neutral-4 hover:text-black transition-colors"
    >
      <ArrowLeft size={16} /> Back
    </button>
  );

  // Says why the actions below are disabled or gone. Only for other dealers —
  // the owner already has the status badge and drives it from the edit screen.
  const notices =
    item.isOwner !== true && item.status !== 'available' ? (
      <div className="flex items-center gap-2 bg-neutral-9 border border-neutral-8 rounded-lg px-4 py-3">
        <Lock className="w-4 h-4 text-neutral-5 shrink-0" />
        <p className="text-sm font-medium text-neutral-3">
          {item.status === 'reserved'
            ? 'Reserved — a deal has been agreed on this item, so it cannot be bought right now.'
            : 'Sold — this item is no longer for sale.'}
        </p>
      </div>
    ) : null;

  const gallery = (
    <ListingGallery
      photos={item.photos}
      alt={`${item.brand} ${item.model}`}
      emptyIcon={Package}
      // A fragment, so both controls stay direct children of the hero's
      // relative box. They never collide: the badge is top-left, the heart
      // top-right. Saving your own stock is meaningless, so the heart is
      // dealers-only — and only while the item could still come back to
      // market, since the backend refuses to save a sold one. The badge is
      // absent unless the backend decided it should show.
      overlay={
        <>
          {item.recentInterest != null && (
            <ListingInterestBadge count={item.recentInterest} />
          )}
          {canWishlist && <FavouriteButton {...favourite} />}
        </>
      }
    />
  );

  const badges = (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`text-xs font-semibold px-2.5 py-1 rounded-full ${meta.badge}`}
      >
        {meta.label}
      </span>
      {item.dealerVerified && (
        <DealerVerifiedBadge onClick={() => setDealerOpen(true)} />
      )}
    </div>
  );

  const title = (
    <div className="min-w-0">
      {/* wrap-anywhere, not break-words: `overflow-wrap: break-word` wraps the
          rendered line but does NOT lower the element's min-content width, so a
          single unbroken token still widens the page. `anywhere` does both. */}
      <h1 className="text-2xl font-bold text-black wrap-anywhere">
        {item.brand} {item.model}
      </h1>
      {item.reference && (
        <p className="text-sm text-neutral-4 mt-1 wrap-anywhere">
          Ref. {item.reference}
        </p>
      )}
    </div>
  );

  const dealerIdentity = (
    <DealerIdentityBlock
      dealerId={item.dealerId}
      dealerName={item.dealerName}
      dealerLocation={item.dealerLocation}
      listingRef={listingRef}
      isOwn={item.isOwner === true}
      onOpenProfile={() => setDealerOpen(true)}
    />
  );

  // The pricing stance, in the module directly above the actions. The offers
  // pill reads the SAME predicate as the offer button below it, so the two
  // cannot disagree — a reserved or sold item shows its price with no pill,
  // matching an offer action that is disabled or gone. "Price on application"
  // is set a step down from a figure because it is a statement about the
  // price, not one; and a sold figure is muted because it is what was asked,
  // not a price anyone can still act on.
  const price = (
    <div className="space-y-2">
      {item.askingPrice != null ? (
        <p
          className={`text-3xl font-bold ${
            item.status === 'sold' ? 'text-neutral-5' : 'text-black'
          }`}
        >
          {fmtGbp(item.askingPrice)}
        </p>
      ) : (
        <p className="text-2xl font-bold text-neutral-2">
          Price on application
        </p>
      )}
      {offerEnabled && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-semibold">
          <Tag size={14} className="shrink-0" />
          {item.askingPrice != null ? 'Offers welcome' : 'Offers only'}
        </span>
      )}
    </div>
  );

  // One ordered list drives the desktop stack and the mobile bar, so the two can
  // never show a different set. Order is the hierarchy: purchase, then offer,
  // then wishlist. A fourth action (the parked "confirm watch") is one more
  // entry here and nothing else.
  const actions: ListingAction[] = item.isOwner
    ? [
        {
          key: 'edit',
          label: 'Edit item',
          icon: Pencil,
          href: `/dealer/inventory/${item.id}/edit`,
          tone: 'primary',
        },
      ]
    : [
        // Omitted, never disabled, when there is no asking price: "price on
        // application" is an invitation to negotiate, not a price to agree.
        ...(canWishlist && item.askingPrice != null
          ? [
              {
                key: 'buy',
                label: `Buy now — ${fmtGbp(item.askingPrice)}`,
                barLabel: 'Buy now',
                icon: Handshake,
                onClick: () => setBuyOpen(true),
                disabled: !buyEnabled,
                tone: 'primary' as const,
              },
            ]
          : []),
        ...(canWishlist
          ? [
              {
                key: 'offer',
                label: 'Make an offer',
                barLabel: 'Offer',
                icon: Tag,
                onClick: () => setOfferOpen(true),
                disabled: !offerEnabled,
                tone: (item.askingPrice != null ? 'secondary' : 'primary') as
                  | 'secondary'
                  | 'primary',
              },
              {
                key: 'wishlist',
                label: favourite.favourited
                  ? 'Saved to wishlist'
                  : 'Add to wishlist',
                icon: Heart,
                onClick: favourite.toggle,
                disabled: favourite.busy,
                active: favourite.favourited,
                iconOnlyInBar: true,
                tone: 'tertiary' as const,
              },
            ]
          : []),
      ];

  // The bar is for the actions a viewing dealer reaches for while scrolling.
  // The owner's single Edit link is not that, so they keep an inline group at
  // every width instead. Must stay null rather than an empty element: the
  // layout adds bottom padding and a bordered bar for anything truthy, so a
  // sold item would otherwise get a blank strip floating over the page.
  const hasStickyBar = item.isOwner !== true && actions.length > 0;

  const primaryActions =
    actions.length > 0 ? (
      <div className={hasStickyBar ? 'hidden lg:block space-y-2' : 'space-y-2'}>
        <ListingActionGroup actions={actions} layout="stack" />
        {favourite.error && (
          <p className="text-sm text-error">{favourite.error}</p>
        )}
      </div>
    ) : null;

  const stickyActions = hasStickyBar ? (
    <ListingActionGroup actions={actions} layout="bar" />
  ) : null;

  // Brand, model and reference deliberately repeat the h1 and its subtitle —
  // the reference does the same, and a specifics block that skipped them would
  // stop being the one place to scan the watch's identity. Every field uses the
  // same `&&` omission idiom, including the ones the schema makes required, so
  // there is no exception to remember and a condition that arrived empty via
  // the API (the DTO is only @IsString()) drops out like anything else.
  const itemSpecifics = (
    <ItemSpecifics
      rows={[
        item.brand && { label: 'Brand', value: item.brand },
        item.model && { label: 'Model', value: item.model },
        item.reference && { label: 'Reference', value: item.reference },
        item.serial && { label: 'Serial', value: item.serial },
        item.year && { label: 'Year', value: item.year },
        item.condition && { label: 'Condition', value: item.condition },
        // Stated either way, never omitted: "no box" is a fact a buyer prices
        // on, not a field that happens to be blank.
        {
          label: 'Box',
          value: item.hasBox ? 'Included' : 'Not included',
          muted: !item.hasBox,
        },
        {
          label: 'Papers',
          value: item.hasPapers ? 'Included' : 'Not included',
          muted: !item.hasPapers,
        },
      ]}
    />
  );

  const description = item.description ? (
    <div className="bg-white border border-neutral-8 rounded-xl p-5">
      <h2 className="text-base font-semibold text-black mb-3">Description</h2>
      {/* whitespace-pre-line is load-bearing: dealers type multi-line notes and
          the newlines are the structure. The auction pages' copy of this block
          omits it and collapses them — do not mirror that here. */}
      <p className="text-sm text-neutral-3 leading-relaxed whitespace-pre-line wrap-anywhere">
        {item.description}
      </p>
    </div>
  ) : null;

  // Somewhere to go when this piece is not the one. SimilarItems renders null
  // when the backend rule finds too few comparable listings, so the slot stays
  // empty rather than sparse.
  const discovery = <SimilarItems itemId={item.id} />;

  // Who you would be dealing with (slot 10). Shown on your own listing too, so
  // the page reads the same for the dealer who owns it as for the dealer
  // weighing it up. The rows stay read-only either way — replying to a review
  // and reporting one as unfair belong on the profile, where the full history
  // is, and the "See all N reviews" link goes there.
  const socialProof = (
    <DealerListingReviews
      dealerId={item.dealerId}
      dealerName={item.dealerName}
    />
  );

  return (
    <>
      <ListingPageLayout
        back={back}
        notices={notices}
        gallery={gallery}
        badges={badges}
        title={title}
        dealerIdentity={dealerIdentity}
        price={price}
        primaryActions={primaryActions}
        itemSpecifics={itemSpecifics}
        description={description}
        discovery={discovery}
        socialProof={socialProof}
        stickyActions={stickyActions}
      />

      {!item.isOwner && (
        <MakeOfferModal
          open={offerOpen}
          onClose={() => setOfferOpen(false)}
          itemId={item.id}
          brand={item.brand}
          model={item.model}
          askingPrice={item.askingPrice}
        />
      )}

      {/* Mount condition is deliberately looser than the button's: refetching
          after a lost race flips the item to reserved, and unmounting the modal
          then would yank away the panel explaining what just happened. */}
      {item.isOwner !== true && item.askingPrice != null && (
        <BuyNowModal
          open={buyOpen}
          onClose={() => setBuyOpen(false)}
          onStale={() => void load()}
          itemId={item.id}
          brand={item.brand}
          model={item.model}
          askingPrice={item.askingPrice}
        />
      )}

      {/* Mounted unconditionally — it caches the profile between opens. */}
      <DealerProfileSheet
        open={dealerOpen}
        onClose={() => setDealerOpen(false)}
        dealerId={item.dealerId}
        dealerName={item.dealerName}
        dealerLocation={item.dealerLocation}
        listingRef={listingRef}
        isOwn={item.isOwner === true}
      />
    </>
  );
}
