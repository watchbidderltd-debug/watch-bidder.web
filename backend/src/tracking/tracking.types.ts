// Provider-agnostic tracking contract. Swapping providers means writing a new
// class that implements TrackingProvider and rebinding TRACKING_PROVIDER in the
// module — nothing in the transaction flow references a concrete provider.

export type NormalizedTrackingStatus =
  | 'pre_transit'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'exception';

export interface NormalizedTrackingEvent {
  status: NormalizedTrackingStatus;
  description: string;
  occurredAt: Date;
}

export interface RegisterTrackerResult {
  trackerId: string;
  status: NormalizedTrackingStatus | null;
}

export interface ParsedWebhook {
  trackerId: string;
  current: NormalizedTrackingStatus | null;
  events: NormalizedTrackingEvent[];
}

export interface TrackingProvider {
  // Register a tracker for a shipment we did NOT create a label for.
  // Throws on provider/registration failure — caller surfaces it non-blockingly.
  registerTracker(
    carrier: string,
    trackingNumber: string,
  ): Promise<RegisterTrackerResult>;

  // Verify the webhook signature and normalise the payload.
  // Throws if the signature is missing or invalid.
  verifyAndParseWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
  ): ParsedWebhook;
}

export const TRACKING_PROVIDER = 'TRACKING_PROVIDER';
