// Which other listings count as "similar" to the one a dealer is looking at,
// and in what order. Kept as a pure function so the rule can be unit-tested
// without a DB and, more importantly, so it can be *explained*: when someone
// asks why a particular watch appeared in the row, the answer is a tier number
// and a comparison, not a model's opinion. That was a deliberate choice — there
// is not enough inventory density to justify anything cleverer.
//
// Candidates are tiered in priority order, each taking the FIRST tier it
// qualifies for:
//   1. same brand and same model family
//   2. same brand, asking price inside the band
//   3. asking price inside the band, any brand
// Anything matching no tier is dropped. A "similar items" row that shows
// unrelated stock is worse than no row at all.

// minResults ships at 1 — any comparable at all gets a row. Inventory is thin
// enough that a stricter gate hides the section on essentially every listing,
// which reads as unbuilt rather than as restraint. It stays a knob so it can be
// raised once there is enough stock for a sparse row to look like a bug again.
export const SIMILAR_DEFAULTS = {
  minResults: 1,
  priceBandPct: 0.25,
} as const;

// Not admin-tunable: the ticket names only the minimum and the band as knobs.
// This one just stops a dense brand (every Rolex in the country) from rendering
// a scroller nobody reaches the end of.
export const SIMILAR_MAX_RESULTS = 12;

export interface SimilarConfig {
  minResults: number;
  priceBandPct: number;
}

export interface PriceBand {
  lo: number;
  hi: number;
}

export interface SimilarCandidate {
  id: string;
  brand: string;
  model: string;
  askingPrice: number | null;
  createdAt: Date;
}

// Brand is free text on the create form (CreateInventoryItemDto.brand is a bare
// @IsString(), and watch-recognition can prefill it), so the same maker reaches
// the database as 'Rolex', 'rolex' and 'Rolex '. Without this the row would
// silently split one brand into three.
export function normaliseBrand(brand: string): string {
  return (brand ?? '').trim().toLowerCase();
}

// There is no model-family column, so the family is the first alphanumeric word
// of the model: 'Submariner Date' and 'Submariner' are one family, as are
// 'Royal Oak' and 'Royal Oak Offshore'. Crude, but deterministic and readable
// in a bug report — and tier 1 also requires the same brand, so a generic first
// word cannot drag in another maker's watches.
//
// Returns '' when the model has no usable word. `model` is NOT NULL but may be
// the empty string, and treating that as a family would make every such item
// identical to every other one.
export function modelFamily(model: string): string {
  const [first] = (model ?? '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  return first ?? '';
}

// Null asking price means "price on application" — an invitation to negotiate,
// not a figure — so there is no band to build. Compared with `== null` rather
// than tested for truthiness: a zero asking price is a real (if odd) row, and
// the same discipline is documented in offers/buy-now-eligibility.ts.
export function priceBand(price: number | null, pct: number): PriceBand | null {
  if (price == null) return null;
  const spread = Math.abs(price) * pct;
  return { lo: price - spread, hi: price + spread };
}

export function similarityTier(
  current: SimilarCandidate,
  candidate: SimilarCandidate,
  band: PriceBand | null,
): 1 | 2 | 3 | null {
  const sameBrand =
    normaliseBrand(candidate.brand) === normaliseBrand(current.brand);

  const family = modelFamily(current.model);
  if (sameBrand && family !== '' && modelFamily(candidate.model) === family) {
    return 1;
  }

  // No band means the listing itself is priced on application. Tier 2 relaxes
  // to brand alone so those listings still get a row — they are typically the
  // high-value pieces, exactly where a dead end hurts most. Tier 3 is skipped
  // entirely: it is *only* a price comparison, so with no price to compare it
  // would just be arbitrary stock wearing a "similar" label.
  if (band == null) return sameBrand ? 2 : null;

  const inBand =
    candidate.askingPrice != null &&
    candidate.askingPrice >= band.lo &&
    candidate.askingPrice <= band.hi;

  if (sameBrand && inBand) return 2;
  if (inBand) return 3;
  return null;
}

// Distance from the current item's asking price, used to order within a tier.
// Unpriced items share one bucket at the end of their tier. MAX_SAFE_INTEGER
// rather than Infinity on purpose: subtracting two Infinities yields NaN, which
// would quietly poison the comparator.
function priceDistance(
  current: SimilarCandidate,
  candidate: SimilarCandidate,
): number {
  if (current.askingPrice == null || candidate.askingPrice == null) {
    return Number.MAX_SAFE_INTEGER;
  }
  return Math.abs(candidate.askingPrice - current.askingPrice);
}

// The ranked row. Ordering is tier, then closest price, then newest, then id.
// That last tiebreak looks redundant but is the point of the whole exercise:
// without it two items sharing a tier, a price and a timestamp could swap
// places between requests, and "deterministic" would stop being true.
export function rankSimilar<T extends SimilarCandidate>(
  current: SimilarCandidate,
  candidates: T[],
  config: SimilarConfig = SIMILAR_DEFAULTS,
  max: number = SIMILAR_MAX_RESULTS,
): T[] {
  const band = priceBand(current.askingPrice, config.priceBandPct);

  const ranked = candidates
    // The SQL already excludes the item being viewed. Repeated here so the rule
    // cannot offer you the listing you are already on if that predicate is ever
    // edited — two cheap guards for one embarrassing bug.
    .filter((c) => c.id !== current.id)
    .map((item) => ({ item, tier: similarityTier(current, item, band) }))
    .filter((r): r is { item: T; tier: 1 | 2 | 3 } => r.tier !== null)
    .sort(
      (a, b) =>
        a.tier - b.tier ||
        priceDistance(current, a.item) - priceDistance(current, b.item) ||
        b.item.createdAt.getTime() - a.item.createdAt.getTime() ||
        (a.item.id < b.item.id ? -1 : a.item.id > b.item.id ? 1 : 0),
    )
    .map((r) => r.item);

  // The sparse-row gate, deliberately checked before the cap: once inventory is
  // dense enough for it to matter, a half-empty scroller reads as a bug, so the
  // section is hidden entirely rather than shown short. Ships open (see
  // SIMILAR_DEFAULTS) — this is the mechanism, not the current setting.
  if (ranked.length < config.minResults) return [];
  return ranked.slice(0, max);
}
