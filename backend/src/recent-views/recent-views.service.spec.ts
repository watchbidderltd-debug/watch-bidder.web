import {
  mergeRecentViews,
  viewKey,
  type RecentViewCard,
} from './recent-views.service';

// These encode the "Recently viewed" acceptance rules the DB can't: the row is
// most-recent-first, an item whose live row didn't hydrate (the dealer's own
// item or a deleted one — both excluded by the SQL joins) is dropped rather
// than rendered as a hole, and the row is capped at N. If any of these regress,
// a dealer sees stale order, a broken card, or an overflowing row.

const card = (
  kind: RecentViewCard['kind'],
  id: string,
): Omit<RecentViewCard, 'viewedAt'> => ({
  kind,
  id,
  brand: 'Rolex',
  model: 'Submariner',
  reference: '126610LN',
  photos: [],
  status: kind === 'auction' ? 'active' : 'available',
  endsAt: kind === 'auction' ? new Date().toISOString() : null,
  askingPrice: kind === 'inventory' ? 12000 : null,
});

const at = (iso: string) => new Date(iso);

describe('mergeRecentViews', () => {
  it('preserves the history order (already most-recent-first)', () => {
    const history = [
      {
        itemType: 'auction',
        itemId: 'a1',
        viewedAt: at('2026-06-16T10:00:00Z'),
      },
      {
        itemType: 'inventory',
        itemId: 'i1',
        viewedAt: at('2026-06-16T09:00:00Z'),
      },
    ];
    const hydrated = new Map([
      [viewKey('auction', 'a1'), card('auction', 'a1')],
      [viewKey('inventory', 'i1'), card('inventory', 'i1')],
    ]);
    expect(mergeRecentViews(history, hydrated, 12).map((c) => c.id)).toEqual([
      'a1',
      'i1',
    ]);
  });

  it('drops entries whose item did not hydrate (own/deleted)', () => {
    const history = [
      {
        itemType: 'auction',
        itemId: 'a1',
        viewedAt: at('2026-06-16T10:00:00Z'),
      },
      {
        itemType: 'auction',
        itemId: 'gone',
        viewedAt: at('2026-06-16T09:00:00Z'),
      },
      {
        itemType: 'inventory',
        itemId: 'i1',
        viewedAt: at('2026-06-16T08:00:00Z'),
      },
    ];
    // 'gone' is absent from the hydrated map — it must not appear as a hole.
    const hydrated = new Map([
      [viewKey('auction', 'a1'), card('auction', 'a1')],
      [viewKey('inventory', 'i1'), card('inventory', 'i1')],
    ]);
    expect(mergeRecentViews(history, hydrated, 12).map((c) => c.id)).toEqual([
      'a1',
      'i1',
    ]);
  });

  it('keys by type so an auction and inventory item sharing an id do not collide', () => {
    const history = [
      {
        itemType: 'auction',
        itemId: 'x',
        viewedAt: at('2026-06-16T10:00:00Z'),
      },
      {
        itemType: 'inventory',
        itemId: 'x',
        viewedAt: at('2026-06-16T09:00:00Z'),
      },
    ];
    const hydrated = new Map([
      [viewKey('auction', 'x'), card('auction', 'x')],
      [viewKey('inventory', 'x'), card('inventory', 'x')],
    ]);
    const out = mergeRecentViews(history, hydrated, 12);
    expect(out.map((c) => c.kind)).toEqual(['auction', 'inventory']);
  });

  it('trims to the limit, keeping the most recent', () => {
    const history = Array.from({ length: 5 }, (_, i) => ({
      itemType: 'auction',
      itemId: `a${i}`,
      viewedAt: at(`2026-06-16T1${5 - i}:00:00Z`),
    }));
    const hydrated = new Map(
      history.map((h) => [
        viewKey('auction', h.itemId),
        card('auction', h.itemId),
      ]),
    );
    expect(mergeRecentViews(history, hydrated, 3).map((c) => c.id)).toEqual([
      'a0',
      'a1',
      'a2',
    ]);
  });

  it('attaches each row its viewedAt', () => {
    const history = [
      {
        itemType: 'auction',
        itemId: 'a1',
        viewedAt: at('2026-06-16T10:00:00Z'),
      },
    ];
    const hydrated = new Map([
      [viewKey('auction', 'a1'), card('auction', 'a1')],
    ]);
    expect(mergeRecentViews(history, hydrated, 12)[0].viewedAt).toEqual(
      at('2026-06-16T10:00:00Z'),
    );
  });
});
