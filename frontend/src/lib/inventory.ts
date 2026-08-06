// Shared types + helpers for the dealer inventory surface.

import { listingRefParams, type ListingRef } from './listing-ref';

export type InventoryStatus = 'available' | 'reserved' | 'sold' | 'hidden';

export const INVENTORY_STATUSES: InventoryStatus[] = [
  'available',
  'reserved',
  'sold',
  'hidden',
];

export interface InventoryItem {
  id: string;
  dealerId: string;
  brand: string;
  model: string;
  reference: string;
  serial: string;
  year: string;
  condition: string;
  hasBox: boolean;
  hasPapers: boolean;
  description: string;
  askingPrice: number | null;
  photos: string[];
  status: InventoryStatus;
  createdAt: string;
  updatedAt: string;
}

// Public-facing item (browse / detail) carries the owning dealer's identity
// and whether the viewer has already saved it to their wishlist.
export interface InventoryItemWithDealer extends InventoryItem {
  dealerName: string;
  dealerLocation: string | null;
  // True when the owning dealer has an approved application. Drives the
  // "Verified dealer" badge; false simply omits it, there is no negative state.
  dealerVerified: boolean;
  isOwner?: boolean;
  favourited?: boolean;
  // True when the item is sold via a completed deal — status is frozen and the
  // edit UI disables the availability controls.
  statusLocked?: boolean;
  // Distinct other dealers who viewed or saved this listing inside the window
  // an admin configured. Null or absent means render nothing: either you own
  // the listing, it is not on sale, or the count sat below the admin threshold.
  // The backend never sends a below-threshold number, so there is no low count
  // here to hide — do not add a client-side threshold.
  recentInterest?: number | null;
}

// A wishlist entry: the saved item with live owner identity, price and
// availability. `available` is false once the owner marks it sold/reserved/
// hidden, so the wishlist can flag it instead of dropping it.
export interface FavouriteItem extends InventoryItem {
  dealerName: string;
  dealerLocation: string | null;
  dealerVerified: boolean;
  favourited: true;
  available: boolean;
  favouritedAt: string;
}

export interface DealerStorefront {
  dealerId: string;
  dealerName: string;
  dealerLocation: string | null;
  // Storefront-wide, not per item — every item here belongs to this one dealer,
  // so the badge sits in the header beside the name rather than on each card.
  dealerVerified: boolean;
  // recentInterest is null on every item when you are viewing your own
  // storefront; see the note on InventoryItemWithDealer.
  items: (InventoryItem & {
    favourited: boolean;
    recentInterest?: number | null;
  })[];
}

// A non-owner viewing a *hidden* item gets this marker instead of the row.
// Reserved and sold items come back in full: they render as a normal listing
// with a notice and their purchase actions disabled or absent.
export interface UnavailableItem {
  id: string;
  unavailable: true;
  status: 'hidden';
}

// Mirror of the backend's buyNowBlockReason (backend/src/offers/
// buy-now-eligibility.ts). Kept deliberately identical so the button and the
// endpoint can never disagree about when a purchase is possible — including
// `!= null`, which keeps a zero asking price a price rather than a missing one.
export function buyNowVisible(item: InventoryItemWithDealer): boolean {
  return (
    item.isOwner !== true &&
    item.status === 'available' &&
    item.askingPrice != null
  );
}

// Mirror of the backend's makeOffer gate (backend/src/offers/offers.service.ts):
// an available listing is open to offers, and every available listing is —
// there is no per-listing "accepts offers" flag to read. Says nothing about
// askingPrice on purpose: a price-on-application item is offerable precisely
// because it has no figure to agree on. One condition looser than the backend,
// which also rejects a sender who already has an offer pending on the item;
// that is not on the row, so it surfaces on submit instead.
//
// Drives both the offer button and the price module's offers indicator, so the
// two cannot claim different things about the same listing.
export function offersOpen(item: InventoryItemWithDealer): boolean {
  return item.isOwner !== true && item.status === 'available';
}

/**
 * Link to one dealer's storefront: /dealer/inventory/browse filtered to that
 * dealer, which the backend hard-filters to status = 'available'. Built here
 * rather than inline so the surfaces that link to it cannot drift apart.
 *
 * When followed from a listing, that listing rides along in the same
 * refKind/refId/refLabel params the messaging flow already uses, so the
 * storefront can offer a real way back to it instead of stranding the dealer in
 * browse-all. Omit `ref` on surfaces with no originating listing.
 */
export function storefrontHref(dealerId: string, ref?: ListingRef | null) {
  const base = `/dealer/inventory/browse?dealer=${encodeURIComponent(dealerId)}`;
  return ref ? `${base}&${listingRefParams(ref)}` : base;
}

// Saving is allowed while an item could still return to market — a cancelled
// deal puts a reserved item back to available. Sold and hidden are final, and
// the backend rejects them, so the heart must not be offered on either.
export function wishlistAllowed(status: InventoryStatus): boolean {
  return status === 'available' || status === 'reserved';
}

export const STATUS_META: Record<
  InventoryStatus,
  { label: string; badge: string }
> = {
  available: { label: 'Available', badge: 'bg-success/10 text-success' },
  reserved: { label: 'Reserved', badge: 'bg-warning/10 text-warning' },
  sold: { label: 'Sold', badge: 'bg-neutral-8 text-neutral-4' },
  hidden: { label: 'Hidden', badge: 'bg-neutral-8 text-neutral-4' },
};

export const fmtGbp = (n: number) =>
  new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 0,
  }).format(n);
