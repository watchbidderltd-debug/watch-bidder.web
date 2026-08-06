// Shared types + helpers for direct dealer offers and deals.

export type OfferStatus = 'pending' | 'accepted' | 'declined' | 'withdrawn';
export type DealStatus = 'accepted' | 'completed' | 'cancelled';
export type DealRole = 'owner' | 'buyer';
export type ReviewOutcome = 'completed' | 'no_fault' | 'backed_out';

export interface MyReview {
  id: string;
  rating: number;
  outcome: ReviewOutcome;
}

export interface SentOffer {
  id: string;
  itemId: string;
  amount: number;
  message: string | null;
  status: OfferStatus;
  createdAt: string;
  brand: string;
  model: string;
  photos: string[];
  ownerId: string;
  ownerName: string;
}

export interface ReceivedOffer {
  id: string;
  itemId: string;
  amount: number;
  message: string | null;
  status: OfferStatus;
  createdAt: string;
  brand: string;
  model: string;
  photos: string[];
  itemStatus: string;
  senderId: string;
  senderName: string;
}

export interface DealListItem {
  id: string;
  agreedPrice: number;
  brand: string;
  model: string;
  reference: string;
  status: DealStatus;
  conversationId: string | null;
  buyerId: string;
  createdAt: string;
  photos: string[] | null;
  counterpartyName: string;
  role: DealRole;
  reviewed: boolean;
}

// A standing "leave a review" nudge for one concluded deal the viewer has not
// reviewed or dismissed. Feeds the dashboard "Reviews pending" card.
export interface ReviewPrompt {
  id: string;
  brand: string;
  model: string;
  agreedPrice: number;
  photos: string[] | null;
  counterpartyName: string;
}

export interface DealDetail {
  id: string;
  agreedPrice: number;
  brand: string;
  model: string;
  reference: string;
  status: DealStatus;
  conversationId: string | null;
  ownerId: string;
  buyerId: string;
  itemId: string | null;
  createdAt: string;
  role: DealRole;
  counterpartyId: string;
  counterpartyName: string;
  dispute: { id: string; status: 'open' | 'resolved'; createdAt: string } | null;
  myReview: MyReview | null;
}

// The three deal outcomes a reviewer must pick exactly one of.
export const REVIEW_OUTCOME_META: {
  value: ReviewOutcome;
  label: string;
  description: string;
}[] = [
  {
    value: 'completed',
    label: 'Deal completed',
    description: 'The exchange went through as agreed.',
  },
  {
    value: 'no_fault',
    label: "Didn't complete — no fault / mutual",
    description: 'It fell through, but no one is to blame.',
  },
  {
    value: 'backed_out',
    label: 'Didn’t complete — the other dealer backed out',
    description: 'The other dealer pulled out of the agreed deal.',
  },
];

export const OFFER_STATUS_META: Record<
  OfferStatus,
  { label: string; badge: string }
> = {
  pending: { label: 'Pending', badge: 'bg-warning/10 text-warning' },
  accepted: { label: 'Accepted', badge: 'bg-success/10 text-success' },
  declined: { label: 'Declined', badge: 'bg-neutral-8 text-neutral-4' },
  withdrawn: { label: 'Withdrawn', badge: 'bg-neutral-8 text-neutral-4' },
};

export const DEAL_STATUS_META: Record<
  DealStatus,
  { label: string; badge: string }
> = {
  accepted: { label: 'Agreed', badge: 'bg-success/10 text-success' },
  completed: { label: 'Completed', badge: 'bg-primary/10 text-primary' },
  cancelled: { label: 'Cancelled', badge: 'bg-neutral-8 text-neutral-4' },
};

// The parsed error body from an axios failure, or null. Callers branch on the
// backend's machine-readable `code` (and any fields sent alongside it) rather
// than matching on the human message, which is free to be reworded.
export function apiErrorData(e: unknown): Record<string, unknown> | null {
  const data =
    typeof e === 'object' && e !== null && 'response' in e
      ? (e as { response?: { data?: unknown } }).response?.data
      : undefined;
  return typeof data === 'object' && data !== null
    ? (data as Record<string, unknown>)
    : null;
}

// Pull a human message out of an axios error, falling back to a default.
export function apiErrorMessage(e: unknown, fallback: string): string {
  const message =
    typeof e === 'object' && e !== null && 'response' in e
      ? (e as { response?: { data?: { message?: string | string[] } } })
          .response?.data?.message
      : undefined;
  if (Array.isArray(message)) return message.join(', ');
  if (typeof message === 'string') return message;
  return fallback;
}
