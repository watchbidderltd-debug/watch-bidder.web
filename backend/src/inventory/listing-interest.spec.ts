import {
  recentInterest,
  recentInterestByItem,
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

  // The shipped default shows any interest at all, which is the launch
  // setting while inventory is thin — a stricter gate would hide the badge on
  // essentially every listing. Asserted through the rule rather than by
  // reading the constant, so raising the default silently breaks this.
  it('shows a single interested dealer under the shipped defaults', () => {
    expect(recentInterest(['a'], [], [], INTEREST_DEFAULTS)).toBe(1);
  });

  // Still nothing for an untouched listing, even at the permissive default.
  // The floor is "no interest", not "one dealer" — a 0 must never render.
  it('shows nothing for an untouched listing under the shipped defaults', () => {
    expect(recentInterest([], [], [], INTEREST_DEFAULTS)).toBeNull();
  });
});

describe('recentInterestByItem', () => {
  const view = (itemId: string, dealerId: string) => ({ itemId, dealerId });

  // A grid asks about many items at once. Rows arrive interleaved from one
  // query per table, so the split by item is the whole job — get it wrong and
  // one listing wears another's number.
  it('keeps each listing to its own dealers', () => {
    const counts = recentInterestByItem(
      [view('a', 'd1'), view('b', 'd2'), view('a', 'd3')],
      [],
      [],
      open,
    );
    expect(counts.get('a')).toBe(2);
    expect(counts.get('b')).toBe(1);
  });

  // The batch path must not become a second, subtly different rule. Same
  // dealer, both signals, one listing — still one interested dealer.
  it('applies the union rule per listing, not a sum', () => {
    const counts = recentInterestByItem(
      [view('a', 'd1')],
      [view('a', 'd1')],
      [],
      open,
    );
    expect(counts.get('a')).toBe(1);
  });

  // One viewer looking at a page of results is excluded from every card on it,
  // not just the one they opened before.
  it('excludes the viewer across every listing', () => {
    const counts = recentInterestByItem(
      [view('a', 'self'), view('b', 'self'), view('b', 'd2')],
      [],
      ['self'],
      open,
    );
    expect(counts.has('a')).toBe(false);
    expect(counts.get('b')).toBe(1);
  });

  // Below-threshold listings are absent rather than present with a small
  // number: a card cannot render what it was never handed, so no grid can leak
  // a low count the detail page would have withheld.
  it('omits below-threshold listings from the map entirely', () => {
    const counts = recentInterestByItem([view('a', 'd1')], [], [], {
      windowDays: 7,
      minDealers: 3,
    });
    expect(counts.has('a')).toBe(false);
    expect(counts.get('a')).toBeUndefined();
  });

  // A listing nobody has touched simply never appears, which must look
  // identical to one that fell below the gate.
  it('omits listings with no activity', () => {
    expect(recentInterestByItem([], [], [], open).size).toBe(0);
  });
});
