import {
  recentInterest,
  INTEREST_DEFAULTS,
  type InterestConfig,
} from './listing-interest';

// Counting tests must not be silently gated by the display threshold, so they
// run with the gate open and exercise it separately below.
const open: InterestConfig = { windowDays: 7, minDealers: 1 };

describe('recentInterest', () => {
  // The two sources overlap by construction — a dealer who saves an item has
  // almost always viewed it first — so adding the two counts would count most
  // interested dealers twice and roughly double every published number.
  it('counts a dealer who both viewed and saved only once', () => {
    expect(recentInterest(['a', 'b'], ['a'], [], open)).toBe(2);
  });

  // The detail page records the viewer's own view on every visit, so without
  // this exclusion every listing would show at least "1 interested" to whoever
  // opened it, and a reload would look like someone else arriving.
  it('never counts the dealer doing the looking', () => {
    expect(recentInterest(['self', 'a'], ['self'], ['self'], open)).toBe(1);
  });

  // POST /dealer/recent-views has no ownership check — the frontend skipping
  // own items is a convention, not a guarantee — so an owner's own view row can
  // exist for their own listing and must not inflate what others are shown.
  it("never counts the listing owner's own activity", () => {
    expect(recentInterest(['owner'], [], ['viewer', 'owner'], open)).toBeNull();
  });

  // The ticket forbids advertising low interest. Returning the real number and
  // hiding it in the UI would still leave it readable in the network tab, so
  // the number must not survive this function.
  it('withholds the number below the threshold rather than reporting it', () => {
    const gated = recentInterest(['a', 'b'], [], [], {
      windowDays: 7,
      minDealers: 3,
    });
    expect(gated).toBeNull();
    expect(gated).not.toBe(2);
  });

  // Pins >= rather than >, so an admin raising the threshold from 3 to 4 gets
  // exactly the effect the settings page describes.
  it('shows the count when it exactly meets the threshold', () => {
    expect(
      recentInterest(['a', 'b', 'c'], [], [], {
        windowDays: 7,
        minDealers: 3,
      }),
    ).toBe(3);
  });

  // Nothing at all must render for an untouched listing. A 0 reaching the
  // frontend invites a "0 interested" badge, which reads worse than no badge.
  it('reports no interest as null rather than zero', () => {
    expect(recentInterest([], [], [], open)).toBeNull();
  });

  // The count is defended by the Set, not by the tables' unique constraints, so
  // a dropped constraint or a third activity source cannot silently inflate it.
  it('collapses duplicate ids arriving from one source', () => {
    expect(recentInterest(['a', 'a', 'b'], [], [], open)).toBe(2);
  });

  // An admin may choose to show interest from a single dealer; the platform
  // must not ship that by default, because at 1 the badge narrates one
  // identifiable dealer's browsing to a stranger.
  it('ships a default threshold above a single dealer', () => {
    expect(INTEREST_DEFAULTS.minDealers).toBeGreaterThan(1);
  });
});
