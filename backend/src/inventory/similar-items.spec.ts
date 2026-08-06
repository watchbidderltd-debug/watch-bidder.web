import {
  modelFamily,
  normaliseBrand,
  priceBand,
  rankSimilar,
  similarityTier,
  SIMILAR_DEFAULTS,
  SIMILAR_MAX_RESULTS,
  type SimilarCandidate,
} from './similar-items';

// createdAt is one of the tiebreaks, so every fixture shares a fixed clock and
// only the tests that care about recency vary it. A spec that depended on wall
// time here would pass or fail by accident.
const T0 = new Date('2026-01-01T00:00:00Z');

function watch(
  id: string,
  over: Partial<SimilarCandidate> = {},
): SimilarCandidate {
  return {
    id,
    brand: 'Rolex',
    model: 'Submariner Date',
    askingPrice: 10000,
    createdAt: T0,
    ...over,
  };
}

const current = watch('current');

// Ordering tests must not be silently gated by the sparse-row minimum, so they
// run with the gate open and exercise it separately below.
const open = { minResults: 1, priceBandPct: 0.25 };

// The gate ships open (SIMILAR_DEFAULTS.minResults is 1), so the tests that
// exercise the sparse-row rule set their own threshold. Written against the
// default they would degenerate into "no candidates yields no row" and stop
// covering the rule the moment someone retunes the launch setting.
const strict = { minResults: 4, priceBandPct: 0.25 };

const ids = (items: SimilarCandidate[]) => items.map((i) => i.id);

describe('modelFamily', () => {
  // There is no model-family column, so the whole of tier 1 rests on this one
  // derivation. If it stops collapsing variants, tier 1 stops matching anything
  // and the row quietly degrades to price-only similarity.
  it('collapses variant suffixes onto the base model', () => {
    expect(modelFamily('Submariner Date')).toBe('submariner');
    expect(modelFamily('Submariner')).toBe('submariner');
    expect(modelFamily('Royal Oak Offshore')).toBe('royal');
  });

  // Punctuation splits like whitespace, so hyphenated models do not become a
  // family of one that matches nothing.
  it('splits on punctuation as well as spaces', () => {
    expect(modelFamily('GMT-Master II')).toBe('gmt');
  });

  // `model` is NOT NULL but may be ''. An empty family treated as a real value
  // would make every blank-model item "the same family" as every other, which
  // is the worst possible tier-1 match.
  it('returns no family for an empty or punctuation-only model', () => {
    expect(modelFamily('')).toBe('');
    expect(modelFamily('  -- ')).toBe('');
  });
});

describe('normaliseBrand', () => {
  // Brand is free text on the create form and can be prefilled by watch
  // recognition, so one maker reaches the database in several spellings.
  // Without normalisation the row splits a brand into two that never match.
  it('ignores case and surrounding whitespace', () => {
    expect(normaliseBrand('  rolex ')).toBe(normaliseBrand('Rolex'));
  });
});

describe('priceBand', () => {
  // "Price on application" is an invitation to negotiate, not a figure — there
  // is nothing to build a band around.
  it('has no band for an unpriced item', () => {
    expect(priceBand(null, 0.25)).toBeNull();
  });

  // Pins `== null` rather than a falsiness check. A zero asking price is a real
  // row; treating it as missing would silently switch that listing onto the
  // brand-only fallback path instead of comparing prices.
  it('treats a zero asking price as a price, not a missing one', () => {
    expect(priceBand(0, 0.25)).toEqual({ lo: 0, hi: 0 });
  });

  it('spreads the band by the configured percentage', () => {
    expect(priceBand(10000, 0.25)).toEqual({ lo: 7500, hi: 12500 });
  });
});

describe('similarityTier', () => {
  const band = priceBand(10000, 0.25);

  // The acceptance-critical rule: each candidate takes the first tier it
  // qualifies for, so a same-brand-same-family watch can never be demoted to a
  // price-only match.
  it('assigns the first tier a candidate qualifies for', () => {
    expect(similarityTier(current, watch('a'), band)).toBe(1);
    expect(
      similarityTier(current, watch('b', { model: 'Daytona' }), band),
    ).toBe(2);
    expect(
      similarityTier(
        current,
        watch('c', { brand: 'Omega', model: 'Speedmaster' }),
        band,
      ),
    ).toBe(3);
  });

  // Brand and family are the identity of a watch; price is the fallback axis,
  // not a filter layered on top of tier 1. A £50k Submariner is still the most
  // comparable thing to a £10k Submariner that we have.
  it('keeps a same-family match in tier 1 far outside the price band', () => {
    const far = watch('far', { askingPrice: 50000 });
    expect(similarityTier(current, far, band)).toBe(1);
  });

  // A row that pads itself with unrelated stock is worse than no row: it
  // teaches dealers to ignore the section.
  it('excludes a different brand priced outside the band', () => {
    const unrelated = watch('u', {
      brand: 'Omega',
      model: 'Speedmaster',
      askingPrice: 50000,
    });
    expect(similarityTier(current, unrelated, band)).toBeNull();
  });

  // Same maker, different family, wrong money — the ticket's tier 2 requires
  // both halves, so brand alone must not be enough when a band exists.
  it('excludes a same-brand item priced outside the band', () => {
    const far = watch('far', { model: 'Daytona', askingPrice: 50000 });
    expect(similarityTier(current, far, band)).toBeNull();
  });

  // Boundary. The band is stated as inclusive; an exclusive comparison would
  // drop exactly the closest matches on each side.
  it('includes both edges of the band and nothing beyond them', () => {
    const other = { brand: 'Omega', model: 'Speedmaster' };
    expect(
      similarityTier(
        current,
        watch('lo', { ...other, askingPrice: 7500 }),
        band,
      ),
    ).toBe(3);
    expect(
      similarityTier(
        current,
        watch('hi', { ...other, askingPrice: 12500 }),
        band,
      ),
    ).toBe(3);
    expect(
      similarityTier(
        current,
        watch('u1', { ...other, askingPrice: 7499 }),
        band,
      ),
    ).toBeNull();
    expect(
      similarityTier(
        current,
        watch('u2', { ...other, askingPrice: 12501 }),
        band,
      ),
    ).toBeNull();
  });

  // Normalisation has to reach the tier check itself, not just the helper —
  // 'rolex ' and 'Rolex' are one maker and must land in tier 1 together.
  it('matches brands that differ only by case or whitespace', () => {
    const scruffy = watch('s', { brand: '  rolex ' });
    expect(similarityTier(current, scruffy, band)).toBe(1);
  });

  // Two blank models are not "the same family" — they are two items nobody
  // filled in. Falling through to the price tiers is the honest answer.
  it('never matches two blank models as a family', () => {
    const blank = watch('blank', { model: '' });
    expect(similarityTier(watch('cur', { model: '' }), blank, band)).toBe(2);
  });

  // An unpriced candidate is still the same watch, so tier 1 accepts it...
  it('allows an unpriced candidate into tier 1', () => {
    const poa = watch('poa', { askingPrice: null });
    expect(similarityTier(current, poa, band)).toBe(1);
  });

  // ...but tiers 2 and 3 are price comparisons, and there is no price to
  // compare. Letting it through would put an unpriced watch in a band it was
  // never measured against.
  it('keeps an unpriced candidate out of the price tiers', () => {
    const poa = watch('poa', { model: 'Daytona', askingPrice: null });
    expect(similarityTier(current, poa, band)).toBeNull();
  });

  // When the listing itself is priced on application there is no band, so tier
  // 2 relaxes to brand alone — those are typically the high-value pieces, and a
  // dead end there is the most expensive one to hit.
  it('falls back to brand alone when the current item has no price', () => {
    const poa = watch('cur', { askingPrice: null });
    expect(similarityTier(poa, watch('a'), null)).toBe(1);
    expect(similarityTier(poa, watch('b', { model: 'Daytona' }), null)).toBe(2);
  });

  // Tier 3 is *only* a price comparison. With no price on the listing it has
  // nothing to stand on, and showing another brand anyway would be arbitrary
  // stock wearing a "similar" label.
  it('drops cross-brand matches when the current item has no price', () => {
    const poa = watch('cur', { askingPrice: null });
    const omega = watch('o', { brand: 'Omega', model: 'Speedmaster' });
    expect(similarityTier(poa, omega, null)).toBeNull();
  });
});

describe('rankSimilar', () => {
  // The row has to read as "most comparable first" or the priority rule is
  // invisible to the dealer, however correct it is internally.
  it('orders tier 1 above tier 2 above tier 3', () => {
    const t1 = watch('t1');
    const t2 = watch('t2', { model: 'Daytona' });
    const t3 = watch('t3', { brand: 'Omega', model: 'Speedmaster' });
    expect(ids(rankSimilar(current, [t3, t2, t1], open))).toEqual([
      't1',
      't2',
      't3',
    ]);
  });

  // Within a tier, the nearest price is the most comparable piece.
  it('orders by closeness of price inside a tier', () => {
    const near = watch('near', { askingPrice: 10500 });
    const far = watch('far', { askingPrice: 40000 });
    expect(ids(rankSimilar(current, [far, near], open))).toEqual([
      'near',
      'far',
    ]);
  });

  // Fresh stock first once price cannot separate two items, matching the
  // newest-first ordering every other inventory surface uses.
  it('prefers newer stock when prices tie', () => {
    const older = watch('older', { createdAt: new Date('2025-06-01') });
    const newer = watch('newer', { createdAt: new Date('2026-06-01') });
    expect(ids(rankSimilar(current, [older, newer], open))).toEqual([
      'newer',
      'older',
    ]);
  });

  // The ticket asks for a *deterministic* rule. Two items sharing a tier, a
  // price and a timestamp are perfectly possible, and without the final id
  // tiebreak they would swap places between requests — which makes the row
  // impossible to reproduce in a bug report.
  it('breaks a total tie by id, whatever order the rows arrive in', () => {
    const a = watch('aaa');
    const z = watch('zzz');
    expect(ids(rankSimilar(current, [z, a], open))).toEqual(['aaa', 'zzz']);
    expect(ids(rankSimilar(current, [a, z], open))).toEqual(['aaa', 'zzz']);
  });

  // Two unpriced items in the same tier must not collapse the comparator into
  // NaN — they share one bucket and fall through to the next tiebreak.
  it('orders unpriced items by the remaining tiebreaks, not at random', () => {
    const poa = watch('cur', { askingPrice: null });
    const a = watch('aaa', { askingPrice: null });
    const z = watch('zzz', { askingPrice: null });
    expect(ids(rankSimilar(poa, [z, a], open))).toEqual(['aaa', 'zzz']);
  });

  // The contract the auction discovery row rests on. An auction has no asking
  // price, so AuctionsService.findSimilarInventory passes null rather than
  // inventing one from the AI valuation or the seller's guide. That must leave a
  // brand-matched row — model family first, then the rest of the brand — and
  // must never fall through to another maker, because with no price to compare
  // a tier-3 match would be arbitrary stock wearing a "similar" label.
  it('keeps a null-price candidate inside its own brand', () => {
    const auction = watch('auction', { askingPrice: null });
    const family = watch('family', { model: 'Submariner' });
    const sameBrand = watch('brand', { model: 'Daytona' });
    const otherBrand = watch('other', { brand: 'Omega', model: 'Speedmaster' });

    expect(
      ids(rankSimilar(auction, [otherBrand, sameBrand, family], open)),
    ).toEqual(['family', 'brand']);
  });

  // The SQL already excludes it, but the rule must not be able to offer the
  // dealer the very listing they are standing on if that predicate is edited.
  it('never returns the item being viewed', () => {
    const same = { ...current };
    const other = watch('other');
    expect(ids(rankSimilar(current, [same, other], open))).toEqual(['other']);
  });

  // The sparse-row rule from the ticket. Once an admin tunes the gate up, a
  // half-empty scroller reads as a bug, so the section is hidden entirely
  // rather than shown short.
  it('returns nothing when fewer matches than the minimum exist', () => {
    const few = Array.from({ length: strict.minResults - 1 }, (_, i) =>
      watch(`w${i}`),
    );
    expect(rankSimilar(current, few, strict)).toEqual([]);
  });

  // The boundary either side of that gate. An off-by-one here does not throw or
  // look broken — it silently withholds the whole feature at the tuned
  // threshold, which is exactly the kind of bug nobody reports.
  it('returns the row at exactly the minimum', () => {
    const enough = Array.from({ length: strict.minResults }, (_, i) =>
      watch(`w${i}`),
    );
    expect(rankSimilar(current, enough, strict)).toHaveLength(
      strict.minResults,
    );
  });

  // The gate counts real matches, not rows fetched: near-misses must not pad
  // the count and trick a sparse row into rendering.
  it('counts only matching items towards the minimum', () => {
    const matches = Array.from({ length: strict.minResults - 1 }, (_, i) =>
      watch(`w${i}`),
    );
    const unrelated = watch('u', {
      brand: 'Casio',
      model: 'F-91W',
      askingPrice: 15,
    });
    expect(rankSimilar(current, [...matches, unrelated], strict)).toEqual([]);
  });

  // The shipped default shows a row off a single comparable — the launch
  // setting while inventory is thin. Raising it silently breaks this.
  it('shows a row for one comparable under the shipped defaults', () => {
    expect(rankSimilar(current, [watch('w0')], SIMILAR_DEFAULTS)).toHaveLength(
      1,
    );
  });

  // Still nothing when there is genuinely no comparable: the floor is "no
  // matches", not "one", however permissive the gate is set.
  it('returns nothing with no comparables under the shipped defaults', () => {
    const unrelated = watch('u', {
      brand: 'Casio',
      model: 'F-91W',
      askingPrice: 15,
    });
    expect(rankSimilar(current, [unrelated], SIMILAR_DEFAULTS)).toEqual([]);
  });

  // A popular brand would otherwise render a scroller nobody reaches the end
  // of. The cap is applied after the gate, so it can never cause the hiding.
  it('caps the row at the maximum', () => {
    const many = Array.from({ length: SIMILAR_MAX_RESULTS + 5 }, (_, i) =>
      watch(`w${i}`),
    );
    expect(rankSimilar(current, many, SIMILAR_DEFAULTS)).toHaveLength(
      SIMILAR_MAX_RESULTS,
    );
  });

  // The band is a knob because inventory density will change. Widening it must
  // actually pull more stock in, or the setting is decorative.
  it('widens the eligible set as the configured band grows', () => {
    const stretch = watch('s', {
      brand: 'Omega',
      model: 'Speedmaster',
      askingPrice: 14000,
    });
    expect(similarityTier(current, stretch, priceBand(10000, 0.25))).toBeNull();
    expect(similarityTier(current, stretch, priceBand(10000, 0.5))).toBe(3);
  });
});
