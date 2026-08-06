/**
 * The "which item is this about?" reference carried from a listing page into a
 * conversation.
 *
 * Conversations are one per dealer pair, forever — the participant key is
 * unique, and reuse is an acceptance criterion. So a thread cannot belong to a
 * listing; the reference has to live on a message instead, in the `type` and
 * `metadata` columns that already exist. offers.service.ts does the same thing
 * with type 'deal_accepted'.
 *
 * The trip is: listing page → URL params → composer chip and draft → message
 * metadata. Everything that parses or formats that reference lives here, so the
 * components stay presentational and the shape is defined once.
 */

export type ListingRefKind = 'inventory' | 'auction';

export interface ListingRef {
  kind: ListingRefKind;
  id: string;
  /** Human label for the item, e.g. "Rolex Submariner Ref. 116610LN". */
  label: string;
}

/** Message `type` marking a message that carries a listing reference. */
export const LISTING_REF_TYPE = 'listing_ref';

/**
 * Labels arrive through the URL, so they are attacker-controllable in the same
 * way any query string is. They are only ever rendered as React text, never as
 * HTML, but they are also stored on the message and shown to the other dealer —
 * so cap the length rather than letting someone paste an essay into a thread.
 */
const LABEL_MAX = 120;

const KINDS: ListingRefKind[] = ['inventory', 'auction'];

function cleanLabel(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, LABEL_MAX) : '';
}

function toRef(kind: unknown, id: unknown, label: unknown): ListingRef | null {
  if (!KINDS.includes(kind as ListingRefKind)) return null;
  if (typeof id !== 'string' || !id.trim()) return null;
  const cleaned = cleanLabel(label);
  if (!cleaned) return null;
  return { kind: kind as ListingRefKind, id: id.trim(), label: cleaned };
}

/** Query string fragment, without a leading `&`. */
export function listingRefParams(ref: ListingRef): string {
  return new URLSearchParams({
    refKind: ref.kind,
    refId: ref.id,
    refLabel: ref.label.slice(0, LABEL_MAX),
  }).toString();
}

export function parseListingRef(
  params: URLSearchParams | null,
): ListingRef | null {
  if (!params) return null;
  return toRef(
    params.get('refKind'),
    params.get('refId'),
    params.get('refLabel'),
  );
}

/** Reads the reference back off a stored message. */
export function listingRefFromMetadata(
  metadata: Record<string, unknown> | null | undefined,
): ListingRef | null {
  if (!metadata) return null;
  return toRef(metadata.kind, metadata.id, metadata.label);
}

/**
 * Both listing surfaces live under /dealer — sellers never see this block, and
 * a seller following one of these links would just bounce off the dealer layout
 * guard. Callers on seller surfaces render the label without the link.
 */
export function listingRefHref(ref: ListingRef): string {
  // Encoded, not interpolated raw: ids arrive through the query string, and a
  // crafted one full of ../ would otherwise resolve to a different route. Real
  // ids are uuids or Better Auth tokens, so encoding never changes them.
  const id = encodeURIComponent(ref.id);
  return ref.kind === 'auction'
    ? `/dealer/auctions/${id}`
    : `/dealer/inventory/${id}`;
}

/**
 * Opening text for the composer. Editable and never sent on its own — the
 * dealer still has to press send, so a mis-click cannot message anyone.
 */
export function listingRefDraft(ref: ListingRef): string {
  return `Hi — I'm interested in your ${ref.label}. Is it still available?`;
}

/** Builds the label a listing page passes in, skipping missing parts. */
export function listingRefLabel(
  brand: string,
  model: string,
  reference?: string | null,
): string {
  return [brand, model, reference ? `Ref. ${reference}` : null]
    .filter(Boolean)
    .join(' ')
    .trim()
    .slice(0, LABEL_MAX);
}
