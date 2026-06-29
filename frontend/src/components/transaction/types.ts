export type TrackingStatus =
  | 'pre_transit'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'exception';

export interface TrackingEvent {
  status: TrackingStatus;
  description: string;
  occurredAt: string;
}

export interface Transaction {
  id: string;
  amount: number;
  status: string;
  createdAt: string;
  auctionId: string;
  brand: string;
  model: string;
  reference: string;
  photos: string[];
  sellerId: string;
  dealerId: string;
  sellerName: string;
  dealerName: string;
  fulfilmentMethod: string | null;
  paymentStatus: string | null;
  trackingCarrier: string | null;
  trackingNumber: string | null;
  trackingStatus: TrackingStatus | null;
  trackingError: string | null;
  trackingEvents?: TrackingEvent[];
  shippedAt: string | null;
  deliveredAt: string | null;
  meetupProposal: {
    location: string;
    dateTime: string;
    proposedBy: string;
    status: string;
  } | null;
  meetupDetails: { location: string; dateTime: string } | null;
  revisedPriceProposal: {
    amount: number;
    reason: string;
    photoUrls: string[];
    proposedAt: string;
    status: 'pending' | 'withdrawn';
  } | null;
  frozenFromStatus: string | null;
  cancellationReason: string | null;
  verificationTimerPausedAt: string | null;
  verificationTimerPausedMs: number;
  verifiedAt: string | null;
  completedAt: string | null;
  autoAcceptedAt: string | null;
  disputeRaisedAt: string | null;
  disputeReference?: string | null;
  disputeFiledBy?: 'seller' | 'dealer' | null;
  disputeFiledAt?: string | null;
  disputeReason?: string | null;
  disputeOutcome?: string | null;
  disputeEvidence?: string[];
  disputeDescription?: string | null;
  fulfilmentShip: boolean;
  fulfilmentMeetup: boolean;
  audience?: string;
}

export interface TransactionEvent {
  id: string;
  event: string;
  actor: string;
  description: string;
  createdAt: string;
}

export type Role = 'seller' | 'dealer';
export type DisputeOrigin = 'general' | 'verification' | 'revised_price';
