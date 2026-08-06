import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '@/lib/api';
import BuyNowModal from './BuyNowModal';

// The real module pulls in better-auth's browser client to attach the session
// token, which has no place in a unit test. Only `post` is exercised here.
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { post: jest.fn() },
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const post = api.post as jest.Mock;

// Shape of an axios failure as `apiErrorData` reads it: the machine-readable
// `code` lives on response.data, never in the message copy.
const axiosError = (data: Record<string, unknown>) => ({ response: { data } });

function renderModal(onStale: jest.Mock) {
  return render(
    <BuyNowModal
      open
      onClose={jest.fn()}
      onStale={onStale}
      itemId="item-1"
      brand="Rolex"
      model="Submariner"
      askingPrice={12500}
    />,
  );
}

const confirm = () =>
  userEvent.click(screen.getByRole('button', { name: /confirm purchase/i }));

describe('BuyNowModal', () => {
  beforeEach(() => post.mockReset());

  // THE REGRESSION. onStale was originally wired only into the two failure
  // branches, so a successful purchase left the page holding its `available`
  // copy of the item: closing the panel returned the dealer to a listing that
  // still advertised "Offers welcome" and an enabled Buy now for a watch they
  // had just bought. Verified against the live app before and after the fix.
  it('asks the page to refetch after a successful purchase', async () => {
    post.mockResolvedValue({ data: { dealId: 'd1', conversationId: 'c1' } });
    const onStale = jest.fn();
    renderModal(onStale);

    await confirm();

    await waitFor(() => expect(onStale).toHaveBeenCalled());
  });

  // The refetch flips the item to reserved underneath the modal. The page mounts
  // it on a looser condition than the buy button precisely so that cannot
  // unmount the panel explaining what just happened — this pins that the
  // confirmation survives its own refetch.
  it('keeps the agreed panel on screen after that refetch', async () => {
    post.mockResolvedValue({ data: { dealId: 'd1', conversationId: 'c1' } });
    const onStale = jest.fn();
    renderModal(onStale);

    await confirm();

    expect(await screen.findByText(/agreed at/i)).toBeInTheDocument();
    expect(screen.getByText(/£12,500/)).toBeInTheDocument();
  });

  // Losing the race means someone else took the item; the listing behind is now
  // wrong in the same way, so it must refetch and show the neutral panel.
  it('refetches when the item was taken first', async () => {
    post.mockRejectedValue(axiosError({ code: 'ITEM_UNAVAILABLE' }));
    const onStale = jest.fn();
    renderModal(onStale);

    await confirm();

    await waitFor(() => expect(onStale).toHaveBeenCalled());
    expect(screen.getByText(/no longer available/i)).toBeInTheDocument();
  });

  // Same reasoning for a price change: the figure on the page is stale, and the
  // dealer must not be able to re-confirm against a number they never saw.
  it('refetches when the asking price changed mid-flow', async () => {
    post.mockRejectedValue(
      axiosError({ code: 'PRICE_CHANGED', askingPrice: 13000 }),
    );
    const onStale = jest.fn();
    renderModal(onStale);

    await confirm();

    await waitFor(() => expect(onStale).toHaveBeenCalled());
    expect(screen.getByText(/asking price changed/i)).toBeInTheDocument();
  });

  // A network blip or a 500 says nothing about the item, so refetching would
  // churn the page for no reason — and a refetch that failed could replace the
  // retryable error panel. Nothing moved, so nothing is stale.
  it('does not refetch on an error that leaves the item unchanged', async () => {
    post.mockRejectedValue(axiosError({ message: 'Something went wrong' }));
    const onStale = jest.fn();
    renderModal(onStale);

    await confirm();

    expect(await screen.findByText(/something went wrong/i)).toBeInTheDocument();
    expect(onStale).not.toHaveBeenCalled();
  });
});
