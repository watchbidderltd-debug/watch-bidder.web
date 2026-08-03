import { messagesLinkForRole } from './messages-link';

// A new-message notification is only useful if its link lands the recipient on
// a page they are allowed to see. Sellers and dealers have separate message
// routes behind separate layout guards, so picking the wrong one turns the
// email's only call to action into a redirect. These cases pin the mapping,
// including the prefixed role variants Better Auth actually stores.

describe('messagesLinkForRole', () => {
  it('sends a seller to the seller messages route', () => {
    expect(messagesLinkForRole('seller', 'c1')).toBe(
      '/seller/messages?conv=c1',
    );
  });

  it('sends a dealer to the dealer messages route', () => {
    expect(messagesLinkForRole('dealer', 'c1')).toBe(
      '/dealer/messages?conv=c1',
    );
  });

  it('treats every seller_* variant as a seller', () => {
    expect(messagesLinkForRole('seller_suspended', 'c1')).toBe(
      '/seller/messages?conv=c1',
    );
  });

  it('treats every dealer_* variant as a dealer', () => {
    expect(messagesLinkForRole('dealer_pending', 'c1')).toBe(
      '/dealer/messages?conv=c1',
    );
  });

  it('falls back to the dealer route for admins and unknown roles', () => {
    expect(messagesLinkForRole('admin', 'c1')).toBe('/dealer/messages?conv=c1');
    expect(messagesLinkForRole(null, 'c1')).toBe('/dealer/messages?conv=c1');
    expect(messagesLinkForRole(undefined, 'c1')).toBe(
      '/dealer/messages?conv=c1',
    );
  });
});
