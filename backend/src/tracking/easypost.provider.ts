import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import type {
  NormalizedTrackingEvent,
  NormalizedTrackingStatus,
  ParsedWebhook,
  RegisterTrackerResult,
  TrackingProvider,
} from './tracking.types';

const API_BASE = 'https://api.easypost.com/v2';

// Carrier label (as shown in the seller's dropdown) → EasyPost carrier code.
// Keys MUST match frontend constants.ts CARRIERS. 'Other' is intentionally
// absent: we omit the carrier and let EasyPost auto-detect from the number.
const CARRIER_CODES: Record<string, string> = {
  'Royal Mail': 'RoyalMail',
  Parcelforce: 'Parcelforce',
  DPD: 'DPDUK',
  Evri: 'Evri',
  DHL: 'DHLExpress',
  UPS: 'UPS',
  FedEx: 'FedEx',
};

// EasyPost tracker status → our normalised set. `null` means "no meaningful
// status" (e.g. unknown) — callers skip it rather than downgrade state.
function mapStatus(raw: string): NormalizedTrackingStatus | null {
  switch (raw) {
    case 'pre_transit':
      return 'pre_transit';
    case 'in_transit':
      return 'in_transit';
    case 'out_for_delivery':
    case 'available_for_pickup':
      return 'out_for_delivery';
    case 'delivered':
      return 'delivered';
    case 'return_to_sender':
    case 'failure':
    case 'error':
    case 'cancelled':
    case 'canceled':
      return 'exception';
    default:
      return null;
  }
}

const STATUS_LABEL: Record<NormalizedTrackingStatus, string> = {
  pre_transit: 'Shipping label created',
  in_transit: 'In transit',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  exception: 'Delivery exception',
};

interface EasyPostTrackingDetail {
  status?: string;
  message?: string;
  datetime?: string;
}

interface EasyPostTracker {
  id?: string;
  status?: string;
  tracking_details?: EasyPostTrackingDetail[];
}

@Injectable()
export class EasyPostProvider implements TrackingProvider {
  private readonly apiKey = process.env.EASYPOST_API_KEY;
  private readonly webhookSecret = process.env.EASYPOST_WEBHOOK_SECRET;

  private authHeader(): string {
    // EasyPost uses HTTP Basic auth: API key as username, empty password.
    return `Basic ${Buffer.from(`${this.apiKey}:`).toString('base64')}`;
  }

  async registerTracker(
    carrier: string,
    trackingNumber: string,
  ): Promise<RegisterTrackerResult> {
    if (!this.apiKey) {
      throw new InternalServerErrorException('EASYPOST_API_KEY not configured');
    }

    const carrierCode = CARRIER_CODES[carrier];
    const res = await fetch(`${API_BASE}/trackers`, {
      method: 'POST',
      headers: {
        Authorization: this.authHeader(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tracker: {
          tracking_code: trackingNumber,
          ...(carrierCode ? { carrier: carrierCode } : {}),
        },
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      // 4xx = bad/unsupported tracking number; surfaced to the seller.
      if (res.status >= 400 && res.status < 500) {
        throw new BadRequestException(
          `Tracking registration rejected (${res.status}): ${body.slice(0, 300)}`,
        );
      }
      throw new InternalServerErrorException(
        `EasyPost tracker create failed (${res.status})`,
      );
    }

    const tracker = (await res.json()) as EasyPostTracker;
    if (!tracker.id) {
      throw new InternalServerErrorException('EasyPost returned no tracker id');
    }
    return {
      trackerId: tracker.id,
      status: tracker.status ? mapStatus(tracker.status) : null,
    };
  }

  verifyAndParseWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
  ): ParsedWebhook {
    if (!this.webhookSecret) {
      throw new InternalServerErrorException(
        'EASYPOST_WEBHOOK_SECRET not configured',
      );
    }

    const provided = headers['x-hmac-signature'];
    const signature = Array.isArray(provided) ? provided[0] : provided;
    if (!signature) {
      throw new UnauthorizedException('Missing webhook signature');
    }

    // Replicates EasyPost's validate_webhook: HMAC-SHA256 over the raw body,
    // keyed by the NFKD-normalised secret, hex digest, prefixed marker.
    const key = Buffer.from(this.webhookSecret.normalize('NFKD'), 'utf8');
    const digest = crypto
      .createHmac('sha256', key)
      .update(rawBody)
      .digest('hex');
    const expected = `hmac-sha256-hex=${digest}`;

    const a = Buffer.from(expected);
    const b = Buffer.from(signature);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    const event = JSON.parse(rawBody.toString('utf8')) as {
      result?: EasyPostTracker;
    };
    const tracker = event.result;
    if (!tracker?.id) {
      throw new BadRequestException('Webhook missing tracker result');
    }

    return {
      trackerId: tracker.id,
      current: tracker.status ? mapStatus(tracker.status) : null,
      events: this.toEvents(tracker.tracking_details ?? []),
    };
  }

  // Collapse raw carrier scans into one event per normalised milestone, keeping
  // the earliest occurrence of each. Matches the "milestones only" decision.
  private toEvents(
    details: EasyPostTrackingDetail[],
  ): NormalizedTrackingEvent[] {
    const sorted = [...details]
      .filter((d) => d.datetime)
      .sort(
        (x, y) =>
          new Date(x.datetime!).getTime() - new Date(y.datetime!).getTime(),
      );

    const seen = new Set<NormalizedTrackingStatus>();
    const events: NormalizedTrackingEvent[] = [];
    for (const d of sorted) {
      const status = d.status ? mapStatus(d.status) : null;
      if (!status || seen.has(status)) continue;
      seen.add(status);
      events.push({
        status,
        description: d.message?.trim() || STATUS_LABEL[status],
        occurredAt: new Date(d.datetime!),
      });
    }
    return events;
  }
}
