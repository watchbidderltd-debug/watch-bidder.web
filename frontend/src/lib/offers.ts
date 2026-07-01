// Shared types + helpers for direct dealer offers and deals.

export type OfferStatus = 'pending' | 'accepted' | 'declined' | 'withdrawn';
export type DealStatus = 'accepted' | 'completed' | 'cancelled';
export type DealRole = 'owner' | 'buyer';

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
  counterpartyName: string;
  dispute: { id: string; status: 'open' | 'resolved'; createdAt: string } | null;
}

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
