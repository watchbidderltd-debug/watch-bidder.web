import { filterWatches, tokenize } from './search.service';

// These encode the acceptance rule for the dealer global search: a free-text
// query matches a watch's brand/model/reference, and multi-word queries are
// order-independent. If matching ever narrows to (say) brand-only or becomes
// order-sensitive, a dealer stops finding watches they expect — these fail.

const rolexSub = { brand: 'Rolex', model: 'Submariner', reference: '126610LN' };
const omega = { brand: 'Omega', model: 'Speedmaster', reference: '310.30' };

describe('search matching', () => {
  it('matches on brand alone', () => {
    expect(filterWatches([rolexSub, omega], tokenize('rolex'))).toEqual([
      rolexSub,
    ]);
  });

  it('matches on model alone', () => {
    expect(filterWatches([rolexSub, omega], tokenize('speedmaster'))).toEqual([
      omega,
    ]);
  });

  it('matches on reference alone', () => {
    expect(filterWatches([rolexSub, omega], tokenize('126610'))).toEqual([
      rolexSub,
    ]);
  });

  it('is case-insensitive', () => {
    expect(filterWatches([rolexSub], tokenize('ROLEX'))).toEqual([rolexSub]);
  });

  it('requires every token to match (AND), across different fields', () => {
    // brand + model tokens, only the Submariner satisfies both.
    expect(
      filterWatches([rolexSub, omega], tokenize('rolex submariner')),
    ).toEqual([rolexSub]);
  });

  it('is order-independent', () => {
    expect(filterWatches([rolexSub], tokenize('submariner rolex'))).toEqual([
      rolexSub,
    ]);
  });

  it('drops rows where any token is unmatched', () => {
    expect(filterWatches([rolexSub], tokenize('rolex speedmaster'))).toEqual(
      [],
    );
  });

  it('tokenize collapses surrounding and repeated whitespace', () => {
    expect(tokenize('  rolex   submariner ')).toEqual(['rolex', 'submariner']);
    expect(tokenize('   ')).toEqual([]);
  });
});
