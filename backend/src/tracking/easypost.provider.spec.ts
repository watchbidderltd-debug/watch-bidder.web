import * as crypto from 'crypto';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';

const SECRET = 'whsec_test_secret';

// Provider reads env in its field initialisers, so set them before importing.
process.env.EASYPOST_WEBHOOK_SECRET = SECRET;
process.env.EASYPOST_API_KEY = 'ek_test_key';

import { EasyPostProvider } from './easypost.provider';

function sign(body: Buffer, secret = SECRET): string {
  const key = Buffer.from(secret.normalize('NFKD'), 'utf8');
  const digest = crypto.createHmac('sha256', key).update(body).digest('hex');
  return `hmac-sha256-hex=${digest}`;
}

function webhook(
  status: string,
  details: { status: string; message?: string; datetime: string }[] = [],
): Buffer {
  return Buffer.from(
    JSON.stringify({
      result: { id: 'trk_123', status, tracking_details: details },
    }),
  );
}

describe('EasyPostProvider.verifyAndParseWebhook', () => {
  const provider = new EasyPostProvider();

  it('rejects a missing signature header', () => {
    expect(() =>
      provider.verifyAndParseWebhook(webhook('delivered'), {}),
    ).toThrow(UnauthorizedException);
  });

  it('rejects a tampered/invalid signature', () => {
    const body = webhook('delivered');
    expect(() =>
      provider.verifyAndParseWebhook(body, {
        'x-hmac-signature': 'hmac-sha256-hex=deadbeef',
      }),
    ).toThrow(UnauthorizedException);
  });

  it('rejects a signature computed with the wrong secret', () => {
    const body = webhook('delivered');
    expect(() =>
      provider.verifyAndParseWebhook(body, {
        'x-hmac-signature': sign(body, 'wrong_secret'),
      }),
    ).toThrow(UnauthorizedException);
  });

  it('accepts a valid signature and normalises the current status', () => {
    const body = webhook('delivered', [
      {
        status: 'delivered',
        message: 'Left with resident',
        datetime: '2026-06-10T10:00:00Z',
      },
    ]);
    const parsed = provider.verifyAndParseWebhook(body, {
      'x-hmac-signature': sign(body),
    });
    expect(parsed.trackerId).toBe('trk_123');
    expect(parsed.current).toBe('delivered');
  });

  it('maps return_to_sender to the exception status', () => {
    const body = webhook('return_to_sender');
    const parsed = provider.verifyAndParseWebhook(body, {
      'x-hmac-signature': sign(body),
    });
    // Exception is the gate signal the UI surfaces prominently — it must never
    // be mistaken for a normal in-transit state.
    expect(parsed.current).toBe('exception');
  });

  it('maps available_for_pickup to out_for_delivery', () => {
    const body = webhook('available_for_pickup');
    const parsed = provider.verifyAndParseWebhook(body, {
      'x-hmac-signature': sign(body),
    });
    expect(parsed.current).toBe('out_for_delivery');
  });

  it('returns null current for an unknown status (never downgrades state)', () => {
    const body = webhook('unknown');
    const parsed = provider.verifyAndParseWebhook(body, {
      'x-hmac-signature': sign(body),
    });
    expect(parsed.current).toBeNull();
  });

  it('collapses repeated scans into one milestone per normalised status, earliest kept', () => {
    const body = webhook('out_for_delivery', [
      {
        status: 'in_transit',
        message: 'Departed London',
        datetime: '2026-06-08T09:00:00Z',
      },
      {
        status: 'in_transit',
        message: 'Arrived Leeds',
        datetime: '2026-06-09T07:00:00Z',
      },
      {
        status: 'out_for_delivery',
        message: 'On van',
        datetime: '2026-06-10T06:00:00Z',
      },
    ]);
    const parsed = provider.verifyAndParseWebhook(body, {
      'x-hmac-signature': sign(body),
    });
    const inTransit = parsed.events.filter((e) => e.status === 'in_transit');
    expect(inTransit).toHaveLength(1);
    expect(inTransit[0].description).toBe('Departed London'); // earliest scan
    expect(parsed.events.map((e) => e.status)).toEqual([
      'in_transit',
      'out_for_delivery',
    ]);
  });
});

describe('EasyPostProvider.registerTracker', () => {
  const provider = new EasyPostProvider();
  const realFetch = global.fetch;

  afterEach(() => {
    global.fetch = realFetch;
  });

  type SentBody = {
    tracker: { carrier?: string; tracking_code: string };
  };
  const sentBody = (fetchMock: jest.Mock): SentBody => {
    const arg = (fetchMock.mock.calls[0] as [unknown, { body: string }])[1];
    return JSON.parse(arg.body) as SentBody;
  };

  it('maps a known carrier label to its EasyPost code and returns the tracker id', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'trk_abc', status: 'pre_transit' }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await provider.registerTracker('Royal Mail', 'RM123GB');

    expect(result).toEqual({ trackerId: 'trk_abc', status: 'pre_transit' });
    const body = sentBody(fetchMock);
    expect(body.tracker.carrier).toBe('RoyalMail');
    expect(body.tracker.tracking_code).toBe('RM123GB');
  });

  it('omits the carrier for "Other" so EasyPost auto-detects', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'trk_xyz', status: 'unknown' }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await provider.registerTracker('Other', 'ZZ999');

    expect(sentBody(fetchMock).tracker.carrier).toBeUndefined();
  });

  it('surfaces a 4xx (bad/unsupported number) as a BadRequestException', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 422,
      text: () => Promise.resolve('invalid tracking_code'),
    }) as unknown as typeof fetch;

    await expect(
      provider.registerTracker('DPD', 'bad-number'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
