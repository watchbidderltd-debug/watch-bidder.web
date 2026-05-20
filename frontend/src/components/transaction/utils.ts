import { DEALER_FEE_RATE } from './constants';
import type { Transaction } from './types';

export function netAmt(gross: number): number {
  return gross - Math.round(gross * DEALER_FEE_RATE);
}

// D2D transactions have no completion fee — both parties transact at face value.
export function txNet(gross: number, audience: string | undefined): number {
  return audience === 'dealers' ? gross : netAmt(gross);
}

export function generateDisputeRef() {
  return `DSP-${Math.floor(1000 + Math.random() * 9000)}`;
}

export function phaseIndex(
  key: string,
  phases: { key: string; label: string }[],
): number {
  return phases.findIndex((p) => p.key === key);
}

export function getDisplayPhase(tx: Transaction): string {
  const s =
    tx.status === 'frozen' ? (tx.frozenFromStatus ?? 'pending') : tx.status;
  // Deal Agreed is always complete — show Fulfilment Selected as the active next step
  if (s === 'pending' || s === 'deal_agreed') return 'fulfilment_selected';
  if (tx.fulfilmentMethod !== 'meetup')
    return s === 'fulfilment_selected' ? 'shipping' : s;
  if (s === 'fulfilment_selected')
    return tx.meetupDetails ? 'verify_watch' : 'arrange_meetup';
  if (s === 'shipping' || s === 'delivery')
    return tx.meetupDetails ? 'verify_watch' : 'arrange_meetup';
  if (s === 'verification') return 'verify_watch';
  if (s === 'complete')
    return tx.fulfilmentMethod === 'meetup' ? 'verify_watch' : 'complete';
  return s;
}

export function formatDate(dateStr: string | null) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr: string | null) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getMeetupEventDate(dateTime: string | null) {
  if (!dateTime) return '—';
  const parsed = new Date(dateTime);
  if (Number.isNaN(parsed.getTime())) return dateTime;
  return parsed.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
