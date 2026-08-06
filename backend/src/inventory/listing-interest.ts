// How many other dealers count as "recent interest" in a listing, and whether
// that number is allowed to be shown at all. Kept as a pure function for the
// same reason as similar-items.ts: the interesting part is not the SQL, it is
// the two policy decisions layered on top of it, and neither is testable inside
// a query string.
//
// Decision 1 — the count is a UNION, not a sum. Views and saves come from two
// tables, but a dealer who saves an item has almost always viewed it first, so
// `count(views) + count(saves)` would count most interested dealers twice and
// roughly double every number the platform publishes.
//
// Decision 2 — below the threshold this returns null, never the real number and
// never 0. The low count does not leave this function, so no caller can leak it
// by accident: not through the API response, not through the network tab. The
// platform must never advertise that nobody wants an item.
//
// The default threshold is 1, so any interest at all is shown. That is a
// deliberate launch setting while inventory is thin — a stricter gate would
// hide the badge on essentially every listing. It is the knob to raise first
// once the dealer base grows, since at 1 the badge can describe a single
// identifiable dealer's browsing to a stranger.

export const INTEREST_DEFAULTS = {
  windowDays: 7,
  minDealers: 1,
} as const;

export interface InterestConfig {
  windowDays: number;
  minDealers: number;
}

// `exclude` carries both the dealer doing the looking and the dealer who owns
// the listing. The viewer, because the detail page records their own view on
// every visit — without this every listing would read at least "1 interested"
// to whoever opened it, and a refresh would look like growth. The owner,
// because POST /dealer/recent-views does not check ownership: the frontend
// skips own items by convention, which is not a guarantee this can rely on.
//
// `windowDays` lives in the config but is applied by the caller, which turns it
// into the SQL date bound. Only `minDealers` is a rule, so only it is used here.
export function recentInterest(
  viewerIds: string[],
  saverIds: string[],
  exclude: string[],
  config: InterestConfig = INTEREST_DEFAULTS,
): number | null {
  const excluded = new Set(exclude);
  const dealers = new Set<string>();

  for (const id of [...viewerIds, ...saverIds]) {
    if (!excluded.has(id)) dealers.add(id);
  }

  return dealers.size >= config.minDealers ? dealers.size : null;
}

export interface InterestRow {
  itemId: string;
  dealerId: string;
}

// The same rule across a whole grid, so a page of cards costs two queries
// instead of two per card. Delegates to recentInterest rather than reimplement
// the union and the gate — one definition of "interested", whichever surface
// asks.
//
// Items below the threshold are absent from the map, not present with a low
// number, so the caller cannot publish one by mistake. Absent therefore covers
// both "not enough interest" and "no activity at all", which are the same thing
// as far as any caller should be able to tell.
export function recentInterestByItem(
  viewRows: InterestRow[],
  saveRows: InterestRow[],
  exclude: string[],
  config: InterestConfig = INTEREST_DEFAULTS,
): Map<string, number> {
  const grouped = new Map<string, { views: string[]; saves: string[] }>();
  const bucket = (itemId: string) => {
    let b = grouped.get(itemId);
    if (!b) {
      b = { views: [], saves: [] };
      grouped.set(itemId, b);
    }
    return b;
  };

  for (const r of viewRows) bucket(r.itemId).views.push(r.dealerId);
  for (const r of saveRows) bucket(r.itemId).saves.push(r.dealerId);

  const counts = new Map<string, number>();
  for (const [itemId, b] of grouped) {
    const count = recentInterest(b.views, b.saves, exclude, config);
    if (count != null) counts.set(itemId, count);
  }
  return counts;
}
