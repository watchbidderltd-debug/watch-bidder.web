/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-floating-promises */
//
// Dev-only tracking simulator. Fires a SIGNED EasyPost-style webhook at the
// local backend so you can walk a transaction through every tracking state by
// hand and watch the UI render each one — no EasyPost account or tunnel needed.
//
// Usage (transaction id is the one in /seller/transactions/<id>):
//   npm run simulate:tracking -- <transactionId> <status>
//
//   status = pre_transit | in_transit | out_for_delivery | delivered | exception
//   (defaults to delivered)
//
// Typical run — refresh the transaction page after each line:
//   npm run simulate:tracking -- 1234-abcd pre_transit
//   npm run simulate:tracking -- 1234-abcd in_transit
//   npm run simulate:tracking -- 1234-abcd out_for_delivery
//   npm run simulate:tracking -- 1234-abcd delivered   # flips to verification, starts 48h timer
//   npm run simulate:tracking -- 1234-abcd exception    # red return-to-sender banner
//
// It will assign a fake tracker id to the transaction if one isn't set yet, so
// you don't need EasyPost registration to succeed first.
import * as dotenv from 'dotenv';
dotenv.config();
import { Pool } from 'pg';
import * as crypto from 'crypto';

const PORT = process.env.PORT || '4000';
const WEBHOOK_URL = `http://localhost:${PORT}/tracking/webhook`;

type Normalized =
  | 'pre_transit'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'exception';

// Our normalised status -> the raw EasyPost status the real provider would send.
const RAW_STATUS: Record<Normalized, string> = {
  pre_transit: 'pre_transit',
  in_transit: 'in_transit',
  out_for_delivery: 'out_for_delivery',
  delivered: 'delivered',
  exception: 'return_to_sender',
};

// Cumulative carrier scans for a normal journey, in order. We include every
// scan up to the requested milestone so the timeline shows full history.
const JOURNEY: { status: Normalized; message: string }[] = [
  { status: 'pre_transit', message: 'Shipping label created' },
  { status: 'in_transit', message: 'Accepted at Royal Mail depot' },
  { status: 'out_for_delivery', message: 'Out for delivery with courier' },
  { status: 'delivered', message: 'Delivered — left in secure location' },
];

function buildDetails(target: Normalized) {
  // Exception path: a couple of normal scans, then return-to-sender.
  const sequence: { status: Normalized; message: string }[] =
    target === 'exception'
      ? [
          JOURNEY[0],
          JOURNEY[1],
          { status: 'exception', message: 'Returned to sender' },
        ]
      : JOURNEY.slice(0, JOURNEY.findIndex((j) => j.status === target) + 1);

  // Space the scans a few hours apart, ending ~now.
  const now = Date.now();
  return sequence.map((s, i) => ({
    status: RAW_STATUS[s.status],
    message: s.message,
    datetime: new Date(
      now - (sequence.length - 1 - i) * 6 * 60 * 60 * 1000,
    ).toISOString(),
  }));
}

function sign(body: Buffer, secret: string): string {
  const key = Buffer.from(secret.normalize('NFKD'), 'utf8');
  const digest = crypto.createHmac('sha256', key).update(body).digest('hex');
  return `hmac-sha256-hex=${digest}`;
}

async function main() {
  const transactionId = process.argv[2];
  const status = (process.argv[3] || 'delivered') as Normalized;

  if (!transactionId || !RAW_STATUS[status]) {
    console.error(
      'Usage: npm run simulate:tracking -- <transactionId> <pre_transit|in_transit|out_for_delivery|delivered|exception>',
    );
    process.exit(1);
  }

  const secret = process.env.EASYPOST_WEBHOOK_SECRET;
  if (!secret) {
    console.error(
      'EASYPOST_WEBHOOK_SECRET is empty in .env — set it (any value) so the signature matches what the backend verifies.',
    );
    process.exit(1);
  }

  const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: { rejectUnauthorized: false },
  });

  const { rows } = await pool.query(
    'SELECT id, status, fulfilment_method, tracking_provider_id FROM transactions WHERE id = $1',
    [transactionId],
  );
  const tx = rows[0];
  if (!tx) {
    console.error(`No transaction ${transactionId}`);
    await pool.end();
    process.exit(1);
  }

  // Ensure the webhook can find this transaction by tracker id. If registration
  // never ran (or failed), assign a deterministic fake id and clear any error.
  let trackerId = tx.tracking_provider_id;
  if (!trackerId) {
    trackerId = `trk_dev_${transactionId.slice(0, 8)}`;
    await pool.query(
      'UPDATE transactions SET tracking_provider_id = $1, tracking_error = NULL WHERE id = $2',
      [trackerId, transactionId],
    );
    console.log(`Assigned fake tracker id ${trackerId} to the transaction.`);
  }

  if (status === 'delivered' && tx.status !== 'delivery') {
    console.warn(
      `Note: transaction status is '${tx.status}', not 'delivery'. The delivered event only auto-advances + starts the 48h timer from the 'delivery' state (seller must have submitted tracking first). The timeline/status will still update.`,
    );
  }

  const payload = {
    description: 'tracker.updated',
    object: 'Event',
    result: {
      id: trackerId,
      object: 'Tracker',
      status: RAW_STATUS[status],
      tracking_details: buildDetails(status),
    },
  };
  const body = Buffer.from(JSON.stringify(payload));

  const res = await fetch(WEBHOOK_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-hmac-signature': sign(body, secret),
    },
    body,
  });

  console.log(
    `→ POST ${WEBHOOK_URL}  status=${status}  HTTP ${res.status} ${await res.text()}`,
  );
  console.log('Refresh the transaction page to see it render.');
  await pool.end();
}

main().catch((err) => {
  console.error('simulate-tracking failed:', err);
  process.exit(1);
});
