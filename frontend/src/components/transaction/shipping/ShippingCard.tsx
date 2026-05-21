'use client';

import { useState } from 'react';
import {
  Truck,
  Check,
  CheckCircle,
  BadgeCheck,
  MessageCircle,
  AlertTriangle,
} from 'lucide-react';
import type { Transaction, Role } from '../types';
import { CARRIERS, CARRIER_TRACKING_URL } from '../constants';
import { formatDate } from '../utils';
import { Card } from '../common/Card';

export function ShippingCard({
  role,
  tx,
  onUpdate,
  onMessage,
}: {
  role: Role;
  tx: Transaction;
  onUpdate: (data: Partial<Transaction>) => Promise<void>;
  onMessage: () => void;
}) {
  const [carrier, setCarrier] = useState(tx.trackingCarrier ?? 'Royal Mail');
  const [trackingNum, setTrackingNum] = useState(tx.trackingNumber ?? '');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showDeliveryConfirm, setShowDeliveryConfirm] = useState(false);
  const hasTracking = !!tx.trackingCarrier;

  const submitForm = async () => {
    setSaving(true);
    const now = new Date().toISOString();
    await onUpdate({
      trackingCarrier: carrier,
      trackingNumber: trackingNum,
      ...(hasTracking
        ? { trackingUpdatedAt: now }
        : { shippedAt: now, status: 'delivery' }),
    });
    setSaving(false);
    setEditing(false);
  };

  const trackingForm = (
    <>
      <div className="space-y-3 mb-4">
        <div>
          <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide">
            Carrier
          </label>
          <select
            value={carrier}
            onChange={(e) => setCarrier(e.target.value)}
            className="mt-1 w-full border border-neutral-7 rounded-lg px-3 py-2 text-sm text-black bg-white focus:outline-none focus:border-primary"
          >
            {CARRIERS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide">
            Tracking Number
          </label>
          <input
            type="text"
            value={trackingNum}
            onChange={(e) => setTrackingNum(e.target.value)}
            placeholder="e.g. RM123456789GB"
            className="mt-1 w-full border border-neutral-7 rounded-lg px-3 py-2 text-sm text-black placeholder:text-neutral-6 focus:outline-none focus:border-primary"
          />
        </div>
      </div>
      <div className="flex gap-2">
        <button
          disabled={
            saving ||
            !trackingNum.trim() ||
            !!tx.disputeRaisedAt ||
            tx.status === 'frozen'
          }
          onClick={submitForm}
          className="flex-1 bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-60"
        >
          {saving
            ? 'Submitting…'
            : hasTracking
              ? 'Update Tracking'
              : 'Submit Tracking'}
        </button>
        {editing && (
          <button
            onClick={() => setEditing(false)}
            className="px-4 text-sm font-semibold text-neutral-4 hover:text-black transition-colors"
          >
            Cancel
          </button>
        )}
      </div>
    </>
  );

  return (
    <Card title="Shipping" icon={Truck}>
      {!hasTracking ? (
        role === 'seller' ? (
          <>
            <p className="text-sm text-neutral-4 mb-4">
              Enter your shipping details so the dealer can track the delivery.
            </p>
            {tx.audience !== 'dealers' && (
              <div className="flex items-center gap-3 bg-success/10 rounded-lg px-4 py-3 mb-4">
                <BadgeCheck size={18} className="text-success shrink-0" />
                <p className="text-sm text-success font-medium">
                  You&apos;re shipping to a verified dealer on our network.
                </p>
              </div>
            )}
            {trackingForm}
          </>
        ) : (
          <div className="text-center py-4">
            <div className="w-10 h-10 bg-neutral-9 rounded-full flex items-center justify-center mx-auto mb-3">
              <Truck size={20} className="text-neutral-5" />
            </div>
            <p className="text-sm font-medium text-black mb-1">
              Waiting for the seller to ship
            </p>
            <p className="text-xs text-neutral-4 mb-4">
              The seller will submit tracking details once the item has been
              dispatched.
            </p>
            <button
              onClick={onMessage}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary/80 transition-colors"
            >
              <MessageCircle size={14} />
              Message Seller
            </button>
          </div>
        )
      ) : editing ? (
        <>
          <p className="text-sm text-neutral-4 mb-4">
            Update the tracking details below.
          </p>
          {trackingForm}
        </>
      ) : (
        <>
          {/* Carrier + tracking info */}
          <div className="bg-neutral-9 rounded-lg p-4 mb-4">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <Truck size={16} className="text-primary" />
                <span className="text-sm font-semibold text-black">
                  {tx.trackingCarrier}
                </span>
              </div>
              {role === 'seller' && !tx.deliveredAt && (
                <button
                  onClick={() => setEditing(true)}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Edit
                </button>
              )}
            </div>
            <p className="text-sm text-neutral-4 mb-2">
              Tracking: {tx.trackingNumber}
            </p>
            {tx.trackingCarrier &&
              tx.trackingNumber &&
              CARRIER_TRACKING_URL[tx.trackingCarrier] && (
                <a
                  href={CARRIER_TRACKING_URL[tx.trackingCarrier]!(
                    tx.trackingNumber,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  Track on {tx.trackingCarrier}&apos;s site →
                </a>
              )}
          </div>

          {/* Tracking timeline — structure ready for live carrier data */}
          <div className="space-y-0 mb-3">
            {(
              [
                {
                  label: 'Shipped',
                  time: formatDate(tx.shippedAt),
                  done: true,
                },
                { label: 'In Transit', time: null, done: false },
                { label: 'Out for Delivery', time: null, done: false },
                {
                  label: 'Delivered',
                  time: tx.deliveredAt ? formatDate(tx.deliveredAt) : null,
                  done: !!tx.deliveredAt,
                },
              ] as { label: string; time: string | null; done: boolean }[]
            ).map((step, i, arr) => (
              <div key={step.label} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${step.done ? 'bg-success text-white' : 'border-2 border-neutral-6'}`}
                  >
                    {step.done && <Check size={12} />}
                  </div>
                  {i < arr.length - 1 && (
                    <div
                      className={`w-0.5 h-8 ${step.done ? 'bg-success' : 'bg-neutral-7'}`}
                    />
                  )}
                </div>
                <div className="pb-4">
                  <p
                    className={`text-sm font-medium ${step.done ? 'text-black' : 'text-neutral-5'}`}
                  >
                    {step.label}
                  </p>
                  <p className="text-[11px] text-neutral-5">
                    {step.time ?? '--'}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-neutral-5 mb-4">
            Real-time tracking sync coming soon. Check the carrier&apos;s site
            for live updates.
          </p>
          {showDeliveryConfirm && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
              <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
                <h2 className="text-lg font-semibold text-black mb-2">
                  Did you receive the watch?
                </h2>
                <p className="text-sm text-neutral-4 mb-4">
                  Confirming delivery will advance the transaction to the
                  verification step.
                </p>
                <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
                  <AlertTriangle
                    size={16}
                    className="text-amber-500 shrink-0 mt-0.5"
                  />
                  <p className="text-sm text-amber-700">
                    Only confirm if the watch has physically arrived.
                  </p>
                </div>
                <div className="flex gap-3 justify-end">
                  <button
                    disabled={saving}
                    onClick={() => setShowDeliveryConfirm(false)}
                    className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    disabled={
                      saving || !!tx.disputeRaisedAt || tx.status === 'frozen'
                    }
                    onClick={async () => {
                      setSaving(true);
                      await onUpdate({
                        deliveredAt: new Date().toISOString(),
                        status: 'verification',
                      });
                      setSaving(false);
                      setShowDeliveryConfirm(false);
                    }}
                    className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    {saving && (
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    )}
                    Yes, Received
                  </button>
                </div>
              </div>
            </div>
          )}
          {role === 'dealer' && !tx.deliveredAt && (
            <button
              disabled={!!tx.disputeRaisedAt || tx.status === 'frozen'}
              onClick={() => setShowDeliveryConfirm(true)}
              className="w-full bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-60"
            >
              Confirm Delivery Received
            </button>
          )}
          {role === 'seller' && !tx.deliveredAt && (
            <p className="text-sm text-neutral-5 text-center">
              Waiting for the dealer to confirm delivery…
            </p>
          )}
          {tx.deliveredAt && (
            <div className="flex items-center gap-2 text-success text-sm font-semibold">
              <CheckCircle size={16} />
              Delivered — {formatDate(tx.deliveredAt)}
            </div>
          )}
        </>
      )}
    </Card>
  );
}
