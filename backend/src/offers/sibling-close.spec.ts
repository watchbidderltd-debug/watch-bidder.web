import { siblingsToNotify } from './sibling-close';

describe('siblingsToNotify', () => {
  const buyer = 'dealer-buyer';
  const other = 'dealer-other';

  // The buyer may hold an older low offer on the item they just bought at the
  // asking price. That offer gets closed with every other sibling, but telling
  // its sender the item "has been reserved for another dealer" would be telling
  // the buyer their own purchase went to someone else.
  it('excludes the offer the buyer themselves sent', () => {
    expect(
      siblingsToNotify(
        [
          { id: 'a', senderId: buyer },
          { id: 'b', senderId: other },
        ],
        buyer,
      ),
    ).toEqual([{ id: 'b', senderId: other }]);
  });

  // Every losing dealer must still learn the item is gone — that is the
  // "other pending offers are closed and their senders notified" requirement.
  it('keeps every other sender', () => {
    const closed = [
      { id: 'a', senderId: other },
      { id: 'b', senderId: 'dealer-third' },
    ];
    expect(siblingsToNotify(closed, buyer)).toEqual(closed);
  });

  // An uncontested item closes no siblings, so nothing may be sent. Guards
  // against a stray "your offer was closed" on an item nobody else bid on.
  it('sends nothing when no offers were closed', () => {
    expect(siblingsToNotify([], buyer)).toEqual([]);
  });
});
