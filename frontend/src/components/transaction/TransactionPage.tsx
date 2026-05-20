"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle,
  XCircle,
  Clock,
  MapPin,
  Shield,
  MessageSquare,
  AlertTriangle,
  Truck,
  CalendarPlus,
  MessageCircle,
  Calendar,
  Send,
  X,
  FileText,
  Upload,
  Camera,
  ChevronLeft,
  ChevronRight,
  BadgeCheck,
} from "lucide-react";
import api from "@/lib/api";
import type { Transaction, TransactionEvent, Role, DisputeOrigin } from "./types";
import {
  SHIP_PHASES,
  MEETUP_PHASES,
  PRE_FULFILMENT_PHASES,
  PHASE_BADGE,
  CARRIERS,
  DISPUTE_ISSUE_CATEGORIES,
  DISPUTE_OUTCOME_OPTIONS,
  DISPUTE_STEPS,
  CARRIER_TRACKING_URL,
} from "./constants";
import {
  txNet,
  generateDisputeRef,
  phaseIndex,
  getDisplayPhase,
  formatDate,
  formatDateTime,
} from "./utils";
import { Card } from "./common/Card";
import { CompleteCard } from "./complete/CompleteCard";
import { CompletedTransactionSummaryCard } from "./complete/CompletedTransactionSummaryCard";
import { DealSummaryCard } from "./common/DealSummaryCard";
import { StatusStepper } from "./common/StatusStepper";
import { FulfilmentCard } from "./fulfilment/FulfilmentCard";
import { PaymentCard } from "./payment/PaymentCard";

export type { Transaction, TransactionEvent, Role };

// ── Step cards ────────────────────────────────────────────────────────────────

function ShippingCard({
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
  const [carrier, setCarrier] = useState(tx.trackingCarrier ?? "Royal Mail");
  const [trackingNum, setTrackingNum] = useState(tx.trackingNumber ?? "");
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
        : { shippedAt: now, status: "delivery" }),
    });
    setSaving(false);
    setEditing(false);
  };

  const trackingForm = (
    <>
      <div className="space-y-3 mb-4">
        <div>
          <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide">Carrier</label>
          <select
            value={carrier}
            onChange={(e) => setCarrier(e.target.value)}
            className="mt-1 w-full border border-neutral-7 rounded-lg px-3 py-2 text-sm text-black bg-white focus:outline-none focus:border-primary"
          >
            {CARRIERS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide">Tracking Number</label>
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
          disabled={saving || !trackingNum.trim() || (!!tx.disputeRaisedAt || tx.status === 'frozen')}
          onClick={submitForm}
          className="flex-1 bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-60"
        >
          {saving ? "Submitting…" : hasTracking ? "Update Tracking" : "Submit Tracking"}
        </button>
        {editing && (
          <button onClick={() => setEditing(false)} className="px-4 text-sm font-semibold text-neutral-4 hover:text-black transition-colors">
            Cancel
          </button>
        )}
      </div>
    </>
  );

  return (
    <Card title="Shipping" icon={Truck}>
      {!hasTracking ? (
        role === "seller" ? (
          <>
            <p className="text-sm text-neutral-4 mb-4">Enter your shipping details so the dealer can track the delivery.</p>
            {tx.audience !== 'dealers' && (
              <div className="flex items-center gap-3 bg-success/10 rounded-lg px-4 py-3 mb-4">
                <BadgeCheck size={18} className="text-success shrink-0" />
                <p className="text-sm text-success font-medium">You&apos;re shipping to a verified dealer on our network.</p>
              </div>
            )}
            {trackingForm}
          </>
        ) : (
          <div className="text-center py-4">
            <div className="w-10 h-10 bg-neutral-9 rounded-full flex items-center justify-center mx-auto mb-3">
              <Truck size={20} className="text-neutral-5" />
            </div>
            <p className="text-sm font-medium text-black mb-1">Waiting for the seller to ship</p>
            <p className="text-xs text-neutral-4 mb-4">The seller will submit tracking details once the item has been dispatched.</p>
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
          <p className="text-sm text-neutral-4 mb-4">Update the tracking details below.</p>
          {trackingForm}
        </>
      ) : (
        <>
          {/* Carrier + tracking info */}
          <div className="bg-neutral-9 rounded-lg p-4 mb-4">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <Truck size={16} className="text-primary" />
                <span className="text-sm font-semibold text-black">{tx.trackingCarrier}</span>
              </div>
              {role === "seller" && !tx.deliveredAt && (
                <button onClick={() => setEditing(true)} className="text-xs font-semibold text-primary hover:underline">
                  Edit
                </button>
              )}
            </div>
            <p className="text-sm text-neutral-4 mb-2">Tracking: {tx.trackingNumber}</p>
            {tx.trackingCarrier && tx.trackingNumber && CARRIER_TRACKING_URL[tx.trackingCarrier] && (
              <a
                href={CARRIER_TRACKING_URL[tx.trackingCarrier]!(tx.trackingNumber)}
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
                { label: "Shipped", time: formatDate(tx.shippedAt), done: true },
                { label: "In Transit", time: null, done: false },
                { label: "Out for Delivery", time: null, done: false },
                { label: "Delivered", time: tx.deliveredAt ? formatDate(tx.deliveredAt) : null, done: !!tx.deliveredAt },
              ] as { label: string; time: string | null; done: boolean }[]
            ).map((step, i, arr) => (
              <div key={step.label} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${step.done ? "bg-success text-white" : "border-2 border-neutral-6"}`}>
                    {step.done && <Check size={12} />}
                  </div>
                  {i < arr.length - 1 && <div className={`w-0.5 h-8 ${step.done ? "bg-success" : "bg-neutral-7"}`} />}
                </div>
                <div className="pb-4">
                  <p className={`text-sm font-medium ${step.done ? "text-black" : "text-neutral-5"}`}>{step.label}</p>
                  <p className="text-[11px] text-neutral-5">{step.time ?? "--"}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-neutral-5 mb-4">Real-time tracking sync coming soon. Check the carrier&apos;s site for live updates.</p>
          {showDeliveryConfirm && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
              <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
                <h2 className="text-lg font-semibold text-black mb-2">Did you receive the watch?</h2>
                <p className="text-sm text-neutral-4 mb-4">
                  Confirming delivery will advance the transaction to the verification step.
                </p>
                <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
                  <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />
                  <p className="text-sm text-amber-700">Only confirm if the watch has physically arrived.</p>
                </div>
                <div className="flex gap-3 justify-end">
                  <button disabled={saving} onClick={() => setShowDeliveryConfirm(false)} className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50">
                    Cancel
                  </button>
                  <button
                    disabled={saving || (!!tx.disputeRaisedAt || tx.status === 'frozen')}
                    onClick={async () => {
                      setSaving(true);
                      await onUpdate({ deliveredAt: new Date().toISOString(), status: "verification" });
                      setSaving(false);
                      setShowDeliveryConfirm(false);
                    }}
                    className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    {saving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                    Yes, Received
                  </button>
                </div>
              </div>
            </div>
          )}
          {role === "dealer" && !tx.deliveredAt && (
            <button
              disabled={(!!tx.disputeRaisedAt || tx.status === 'frozen')}
              onClick={() => setShowDeliveryConfirm(true)}
              className="w-full bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-60"
            >
              Confirm Delivery Received
            </button>
          )}
          {role === "seller" && !tx.deliveredAt && (
            <p className="text-sm text-neutral-5 text-center">Waiting for the dealer to confirm delivery…</p>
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

function useVerificationCountdown(
  deliveredAt: string | null,
  pausedAt: string | null,
  pausedMs: number,
) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  if (!deliveredAt) return null;
  const activePausedMs = pausedAt
    ? now - new Date(pausedAt).getTime()
    : 0;
  const totalPausedMs = pausedMs + activePausedMs;
  const deadline =
    new Date(deliveredAt).getTime() + totalPausedMs + 48 * 60 * 60 * 1000;
  const remaining = deadline - now;
  if (remaining <= 0) return { hours: 0, minutes: 0 };
  const hours = Math.floor(remaining / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  return { hours, minutes };
}

function RevisedPriceModal({
  tx,
  endpoint,
  onClose,
  onSubmitted,
}: {
  tx: Transaction;
  endpoint: string;
  onClose: () => void;
  onSubmitted: () => Promise<unknown>;
}) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    const parsed = parseInt(amount);
    if (!parsed || parsed <= 0) { setError("Enter a valid amount"); return; }
    if (!reason.trim()) { setError("Reason is required"); return; }
    setSaving(true);
    setError("");
    try {
      const form = new FormData();
      form.append("amount", String(parsed));
      form.append("reason", reason.trim());
      for (const f of photos) form.append("photos", f);
      await api.post(`${endpoint}/${tx.id}/revised-price`, form);
      await onSubmitted();
      onClose();
    } catch {
      setError("Failed to send proposal. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
        <h2 className="text-lg font-semibold text-black mb-1">Propose a Revised Price</h2>
        <p className="text-sm text-neutral-4 mb-5">
          If your inspection reveals condition or authenticity details that affect the value, you can propose a revised price. The seller will be notified.
        </p>
        <div className="space-y-4 mb-5">
          <div>
            <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide">Revised Price (£)</label>
            <input
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Original: £${tx.amount.toLocaleString()}`}
              className="mt-1 w-full border border-neutral-7 rounded-lg px-3 py-2 text-sm text-black placeholder:text-neutral-5 focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide">Reason (required)</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="Describe what you found during inspection..."
              className="mt-1 w-full border border-neutral-7 rounded-lg px-3 py-2 text-sm text-black placeholder:text-neutral-5 focus:outline-none focus:border-primary resize-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide">Photos (optional but recommended)</label>
            <label className="mt-1 flex items-center gap-2 border border-dashed border-neutral-6 rounded-lg px-3 py-2.5 cursor-pointer hover:border-primary transition-colors">
              <Upload size={14} className="text-neutral-5" />
              <span className="text-sm text-neutral-4">
                {photos.length > 0 ? `${photos.length} photo${photos.length > 1 ? "s" : ""} selected` : "Add photos"}
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => setPhotos(Array.from(e.target.files ?? []))}
              />
            </label>
          </div>
        </div>
        {error && <p className="text-xs text-error mb-3">{error}</p>}
        <div className="flex gap-3 justify-end">
          <button disabled={saving} onClick={onClose} className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50">
            Cancel
          </button>
          <button
            disabled={saving}
            onClick={handleSubmit}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {saving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
            Send Proposal
          </button>
        </div>
      </div>
    </div>
  );
}

function VerificationCard({
  role,
  tx,
  onUpdate,
  onDispute,
  onRefresh,
  revisedPriceEndpoint,
}: {
  role: Role;
  tx: Transaction;
  onUpdate: (data: Partial<Transaction>) => Promise<void>;
  onDispute: (origin?: DisputeOrigin) => void;
  onRefresh: () => Promise<Transaction>;
  revisedPriceEndpoint: string;
}) {
  const [saving, setSaving] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [showAcceptConfirm, setShowAcceptConfirm] = useState(false);
  const [showProposalModal, setShowProposalModal] = useState(false);
  const countdown = useVerificationCountdown(
    tx.deliveredAt,
    tx.verificationTimerPausedAt,
    tx.verificationTimerPausedMs,
  );
  const proposal = tx.revisedPriceProposal;
  const hasPendingProposal = proposal?.status === "pending";

  if (role === "seller") {
    if (!hasPendingProposal) {
      return (
        <Card title="Verification" icon={Shield}>
          <div className="text-center py-4">
            <div className="w-10 h-10 bg-neutral-9 rounded-full flex items-center justify-center mx-auto mb-3">
              <Clock size={20} className="text-neutral-5" />
            </div>
            <p className="text-sm font-medium text-black mb-1">Waiting for the dealer to verify</p>
            <p className="text-xs text-neutral-4">The dealer has 48 hours to inspect and confirm the watch. You&apos;ll be notified once they respond.</p>
          </div>
        </Card>
      );
    }

    const netOriginal = txNet(tx.amount, tx.audience);
    const netRevised = txNet(proposal!.amount, tx.audience);
    const diff = netRevised - netOriginal;
    const diffSign = diff >= 0 ? "+" : "−";
    const diffAbs = Math.abs(diff);

    return (
      <>
        {showAcceptConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
            <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
              <h2 className="text-lg font-semibold text-black mb-2">Accept revised price?</h2>
              <p className="text-sm text-neutral-4 mb-4">
                You are agreeing to receive{" "}
                <span className="font-bold text-black">£{netRevised.toLocaleString()}</span>{" "}
                instead of the original{" "}
                <span className="font-semibold">£{netOriginal.toLocaleString()}</span>.
                The transaction will advance to payment at the revised amount.
              </p>
              <div className="flex gap-3 justify-end">
                <button disabled={saving} onClick={() => setShowAcceptConfirm(false)} className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50">
                  Cancel
                </button>
                <button
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await api.post(`${revisedPriceEndpoint}/${tx.id}/revised-price/accept`);
                      await onRefresh();
                    } catch (err: unknown) {
                      await onRefresh();
                      if ((err as { response?: { status?: number } })?.response?.status !== 400) throw err;
                    } finally {
                      setSaving(false);
                      setShowAcceptConfirm(false);
                    }
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-success rounded-lg hover:bg-success/90 transition-colors disabled:opacity-50"
                >
                  {saving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  Yes, Accept
                </button>
              </div>
            </div>
          </div>
        )}
        <Card title="Revised Price Proposal" icon={Shield}>
          <div className="space-y-4">
            {/* Amount comparison */}
            <div className="bg-neutral-9 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="text-[11px] text-neutral-5 uppercase tracking-wide">Original</p>
                  <p className="text-lg font-semibold text-neutral-4 line-through">£{netOriginal.toLocaleString()}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-neutral-5 uppercase tracking-wide">Revised</p>
                  <p className="text-2xl font-bold text-black">£{netRevised.toLocaleString()}</p>
                </div>
              </div>
              <p className={`text-sm font-semibold ${diff >= 0 ? "text-success" : "text-error"}`}>
                {diffSign} £{diffAbs.toLocaleString()} ({diffSign}{Math.abs(Math.round((diff / netOriginal) * 100))}%)
              </p>
            </div>

            {/* Reason */}
            <div>
              <p className="text-xs font-semibold text-neutral-4 uppercase tracking-wide mb-1">Dealer&apos;s reason</p>
              <p className="text-sm text-neutral-3">{proposal!.reason}</p>
            </div>

            {/* Photos */}
            {proposal!.photoUrls.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-neutral-4 uppercase tracking-wide mb-2">Photos</p>
                <div className="grid grid-cols-3 gap-2">
                  {proposal!.photoUrls.map((url, i) => (
                    <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="block aspect-square rounded-lg overflow-hidden border border-neutral-7 hover:opacity-90 transition-opacity">
                      <img src={url} alt={`Evidence ${i + 1}`} className="w-full h-full object-cover" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={async () => {
                  const fresh = await onRefresh();
                  if (fresh.revisedPriceProposal) setShowAcceptConfirm(true);
                }}
                className="w-full bg-success text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-success/90 transition-colors flex items-center justify-center gap-2"
              >
                <CheckCircle size={16} />
                Accept Revised Price — £{netRevised.toLocaleString()}
              </button>
              <button
                disabled={rejecting}
                onClick={async () => {
                  setRejecting(true);
                  try {
                    const fresh = await onRefresh();
                    if (!fresh.revisedPriceProposal) return;
                    await api.post(`${revisedPriceEndpoint}/${tx.id}/revised-price/reject`);
                    await onRefresh();
                  } catch (err: unknown) {
                    await onRefresh();
                    if ((err as { response?: { status?: number } })?.response?.status !== 400) throw err;
                  } finally {
                    setRejecting(false);
                  }
                }}
                className="w-full bg-white text-error border border-error text-sm font-semibold py-2.5 rounded-lg hover:bg-error/5 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {rejecting && <span className="w-3.5 h-3.5 border-2 border-error border-t-transparent rounded-full animate-spin" />}
                {!rejecting && <XCircle size={16} />}
                Reject Revised Price
              </button>
            </div>
          </div>
        </Card>
      </>
    );
  }

  return (
    <>
      {showAcceptConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-semibold text-black mb-2">Confirm watch is as described?</h2>
            <p className="text-sm text-neutral-4 mb-6">
              Accepting will advance the transaction to the payment step.
            </p>
            <div className="flex gap-3 justify-end">
              <button disabled={saving} onClick={() => setShowAcceptConfirm(false)} className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50">
                Cancel
              </button>
              <button
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  const now = new Date().toISOString();
                  await onUpdate({ verifiedAt: now, status: "payment" });
                  setSaving(false);
                  setShowAcceptConfirm(false);
                }}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-success rounded-lg hover:bg-success/90 transition-colors disabled:opacity-50"
              >
                {saving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                Yes, Accept
              </button>
            </div>
          </div>
        </div>
      )}
      {showProposalModal && (
        <RevisedPriceModal
          tx={tx}
          endpoint={revisedPriceEndpoint}
          onClose={() => setShowProposalModal(false)}
          onSubmitted={onRefresh}
        />
      )}
      <Card title="Verification" icon={Shield}>
        <p className="text-sm text-neutral-4 mb-4">Verify your watch has been received and authenticated.</p>
        {tx.disputeRaisedAt && (
          <div className="bg-error/10 border border-error/20 rounded-lg p-4 mb-4">
            <p className="text-sm font-semibold text-error">Verification paused due to dispute</p>
            <p className="text-[11px] text-neutral-5 mt-1">The verification timer is paused while a dispute is active.</p>
          </div>
        )}
        {hasPendingProposal && (
          <div className="bg-accent-orange/10 border border-accent-orange/20 rounded-lg p-4 mb-4">
            <p className="text-sm font-semibold text-accent-orange mb-1">Revised price sent — awaiting seller response</p>
            <p className="text-lg font-bold text-black">£{proposal!.amount.toLocaleString()}</p>
            <p className="text-sm text-neutral-4 mt-0.5">{proposal!.reason}</p>
            <p className="text-[11px] text-neutral-5 mt-2">The 48-hour timer is paused while the proposal is outstanding.</p>
          </div>
        )}
        {countdown !== null && !tx.disputeRaisedAt && !hasPendingProposal && (
          <div className="bg-accent-orange/10 rounded-lg p-4 mb-4 flex items-center gap-3">
            <Clock size={18} className="text-accent-orange" />
            <div>
              <p className="text-sm font-semibold text-accent-orange">
                {countdown.hours}h {countdown.minutes}m remaining
              </p>
              <p className="text-[11px] text-neutral-5">You have 48 hours to verify. Auto-accepted after timeout.</p>
            </div>
          </div>
        )}
        {hasPendingProposal ? (
          <button
            disabled={withdrawing}
            onClick={async () => {
              setWithdrawing(true);
              try {
                await api.delete(`${revisedPriceEndpoint}/${tx.id}/revised-price`);
                await onRefresh();
              } catch (err: unknown) {
                await onRefresh();
                if ((err as { response?: { status?: number } })?.response?.status !== 400) throw err;
              } finally {
                setWithdrawing(false);
              }
            }}
            className="w-full border border-neutral-6 text-neutral-3 text-sm font-semibold py-2.5 rounded-lg hover:bg-neutral-9 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {withdrawing && <span className="w-3.5 h-3.5 border-2 border-neutral-4 border-t-transparent rounded-full animate-spin" />}
            Withdraw Proposal
          </button>
        ) : (
          <div className="flex flex-col gap-3">
            <button
              disabled={(!!tx.disputeRaisedAt || tx.status === 'frozen')}
              onClick={() => setShowAcceptConfirm(true)}
              className="w-full bg-success text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-success/90 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <CheckCircle size={16} />
              Accept — Watch received and verified
            </button>
            <button
              disabled={(!!tx.disputeRaisedAt || tx.status === 'frozen')}
              onClick={() => setShowProposalModal(true)}
              className="w-full bg-white border border-primary text-primary text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/5 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              Propose Revised Price
            </button>
            <button
              disabled={(!!tx.disputeRaisedAt || tx.status === 'frozen')}
              onClick={() => onDispute("verification")}
              className="w-full bg-white text-error border border-error text-sm font-semibold py-2.5 rounded-lg hover:bg-error/5 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <XCircle size={16} />
              Reject — Issue with watch
            </button>
          </div>
        )}
      </Card>
    </>
  );
}

const PLACES_AUTOCOMPLETE_URL = "https://places.googleapis.com/v1/places:autocomplete";

function MeetupCard({
  role,
  tx,
  onUpdate,
}: {
  role: Role;
  tx: Transaction;
  onUpdate: (data: Partial<Transaction>) => Promise<void>;
}) {
  const [locationText, setLocationText] = useState("");
  const [locationSelected, setLocationSelected] = useState(false);
  const [predictions, setPredictions] = useState<{ placeId: string; description: string }[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [showing, setShowing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showAcceptConfirm, setShowAcceptConfirm] = useState(false);
  const [showDeclineConfirm, setShowDeclineConfirm] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const proposal = tx.meetupProposal;
  const confirmed = !!tx.meetupDetails;
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY ?? "";
  const todayDate = new Date().toISOString().split("T")[0];

  const searchPlaces = async (value: string) => {
    if (!apiKey || !value.trim()) { setPredictions([]); setShowDropdown(false); return; }
    try {
      const res = await fetch(PLACES_AUTOCOMPLETE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": "suggestions.placePrediction.placeId,suggestions.placePrediction.text" },
        body: JSON.stringify({ input: value, includedRegionCodes: ["gb"], languageCode: "en" }),
      });
      if (!res.ok) { setPredictions([]); setShowDropdown(false); return; }
      const json = await res.json() as { suggestions?: Array<{ placePrediction?: { placeId?: string; text?: { text?: string } } }> };
      const next = (json.suggestions ?? []).map((s) => ({ placeId: s.placePrediction?.placeId ?? "", description: s.placePrediction?.text?.text ?? "" })).filter((s) => s.placeId).slice(0, 5);
      setPredictions(next);
      setShowDropdown(next.length > 0);
    } catch { setPredictions([]); setShowDropdown(false); }
  };

  const handleLocationChange = (v: string) => {
    setLocationText(v);
    setLocationSelected(false);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => searchPlaces(v), 300);
  };

  const selectPrediction = (desc: string) => {
    setLocationText(desc);
    setLocationSelected(true);
    setPredictions([]);
    setShowDropdown(false);
  };

  const resetForm = () => { setLocationText(""); setLocationSelected(false); setPredictions([]); setShowDropdown(false); setDate(""); setTime(""); setShowing(false); };

  // Confirmed state
  if (confirmed) {
    return (
      <Card title="Arrange Meetup" icon={MapPin}>
        <div className="flex items-center gap-3">
          <CheckCircle size={16} className="text-success shrink-0" />
          <div className="flex-1">
            <span className="text-sm font-semibold text-black">{tx.meetupDetails!.location}</span>
            <span className="text-xs text-neutral-5 ml-2">{tx.meetupDetails!.dateTime}</span>
          </div>
          <span className="text-[11px] font-semibold text-success bg-success/10 px-2 py-0.5 rounded-full">Confirmed</span>
        </div>
      </Card>
    );
  }

  // Pending proposal state
  if (proposal && proposal.status === "pending") {
    const isProposer = proposal.proposedBy === role;
    return (
      <>
        {showAcceptConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => !saving && setShowAcceptConfirm(false)}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div className="relative bg-white rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-lg font-semibold text-black mb-2">Accept this meetup proposal?</h2>
              <p className="text-sm text-neutral-4 mb-3">
                You are confirming the meetup at <span className="font-semibold text-black">{proposal.location}</span> on <span className="font-semibold text-black">{proposal.dateTime}</span>.
              </p>
              <p className="text-sm text-amber-700 mb-5">Step 3 (Arrange Meetup) will be marked complete and you will move to Verify &amp; Complete.</p>
              <div className="flex justify-end gap-2">
                <button
                  disabled={saving}
                  onClick={() => setShowAcceptConfirm(false)}
                  className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  disabled={saving || (!!tx.disputeRaisedAt || tx.status === 'frozen')}
                  onClick={async () => {
                    setSaving(true);
                    await onUpdate({ meetupDetails: { location: proposal.location, dateTime: proposal.dateTime }, meetupProposal: { ...proposal, status: "accepted" }, status: "verify_watch" });
                    setShowAcceptConfirm(false);
                    setSaving(false);
                  }}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-success rounded-lg hover:bg-success/90 transition-colors disabled:opacity-50"
                >
                  Yes, Accept
                </button>
              </div>
            </div>
          </div>
        )}

        {showDeclineConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => !saving && setShowDeclineConfirm(false)}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div className="relative bg-white rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-lg font-semibold text-black mb-2">Decline this meetup proposal?</h2>
              <p className="text-sm text-neutral-4 mb-3">
                This proposal will be closed and the seller will be asked to propose a new meetup.
              </p>
              <p className="text-sm text-amber-700 mb-5">You can continue once a new proposal is sent.</p>
              <div className="flex justify-end gap-2">
                <button
                  disabled={saving}
                  onClick={() => setShowDeclineConfirm(false)}
                  className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  disabled={saving || (!!tx.disputeRaisedAt || tx.status === 'frozen')}
                  onClick={async () => {
                    setSaving(true);
                    await onUpdate({ meetupProposal: { ...proposal, status: "declined" } });
                    setShowDeclineConfirm(false);
                    setSaving(false);
                  }}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-error rounded-lg hover:bg-error/90 transition-colors disabled:opacity-50"
                >
                  Yes, Decline
                </button>
              </div>
            </div>
          </div>
        )}

        <Card title="Arrange Meetup" icon={MapPin}>
          <div className="flex items-center gap-3 mb-4">
            <MapPin size={14} className="text-primary shrink-0" />
            <span className="text-sm font-semibold text-black">{proposal.location}</span>
            <span className="text-xs text-neutral-5 ml-1">{proposal.dateTime}</span>
          </div>
          {isProposer ? (
            <div className="flex items-center gap-2 text-xs text-accent-orange font-medium">
              <Clock size={14} />
              Proposal sent — awaiting dealer response
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                disabled={saving || (!!tx.disputeRaisedAt || tx.status === 'frozen')}
                onClick={() => setShowAcceptConfirm(true)}
                className="bg-success text-white text-xs font-semibold px-4 py-2 rounded-lg hover:bg-success/90 transition-colors flex items-center gap-1.5 disabled:opacity-60"
              >
                <CheckCircle size={14} /> Accept
              </button>
              <button
                disabled={saving || (!!tx.disputeRaisedAt || tx.status === 'frozen')}
                onClick={() => setShowDeclineConfirm(true)}
                className="border border-error text-error text-xs font-semibold px-4 py-2 rounded-lg hover:bg-error/5 transition-colors flex items-center gap-1.5 disabled:opacity-60"
              >
                <XCircle size={14} /> Decline
              </button>
            </div>
          )}
        </Card>
      </>
    );
  }

  // Declined proposal state
  if (proposal && proposal.status === "declined") {
    if (role === "dealer") {
      return (
        <Card title="Arrange Meetup" icon={MapPin}>
          <div className="flex items-start gap-3">
            <XCircle size={16} className="text-error shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-black mb-1">Proposal declined</p>
              <p className="text-xs text-neutral-4">Waiting for seller to propose a new meetup slot.</p>
            </div>
          </div>
        </Card>
      );
    }
  }

  // No proposal yet — dealer sees waiting, seller sees CTA
  if (role === "dealer") {
    return (
      <Card title="Arrange Meetup" icon={MapPin}>
        <div className="text-center py-4">
          <div className="w-10 h-10 bg-neutral-9 rounded-full flex items-center justify-center mx-auto mb-3">
            <MapPin size={20} className="text-neutral-5" />
          </div>
          <p className="text-sm font-medium text-black mb-1">Waiting for seller to propose a meetup</p>
          <p className="text-xs text-neutral-4">The seller will propose a location and time for the handover.</p>
        </div>
      </Card>
    );
  }

  const isDeclined = proposal?.status === "declined";
  const canSubmit = (!locationSelected && !!apiKey ? false : !!locationText.trim()) && !!date && !!time;

  return (
    <>
      {/* Proposal modal */}
      {showing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={resetForm}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
          <div className="relative bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="bg-primary/5 px-6 py-5 border-b border-neutral-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <CalendarPlus className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-black">Schedule Meetup</h2>
                    <p className="text-xs text-neutral-4">Propose a time and place to meet</p>
                  </div>
                </div>
                <button onClick={resetForm} className="p-2 hover:bg-neutral-8 rounded-lg transition-colors">
                  <X className="w-5 h-5 text-neutral-4" />
                </button>
              </div>
            </div>
            {/* Body */}
            <div className="px-6 py-5 space-y-5">
              {/* Location */}
              <div className="relative">
                <label className="flex items-center gap-2 text-sm font-semibold text-black mb-2">
                  <MapPin className="w-4 h-4 text-primary" />
                  Meeting Location
                </label>
                <input
                  type="text"
                  value={locationText}
                  onChange={(e) => handleLocationChange(e.target.value)}
                  onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                  placeholder="Search for a location…"
                  className="w-full bg-white border border-neutral-7 rounded-xl px-4 py-3 text-sm text-black placeholder:text-neutral-5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
                {showDropdown && (
                  <ul className="absolute z-10 mt-1 w-full bg-white border border-neutral-7 rounded-lg shadow-md overflow-hidden">
                    {predictions.map((p) => (
                      <li key={p.placeId} onMouseDown={() => selectPrediction(p.description)} className="px-3 py-2.5 text-sm text-black hover:bg-neutral-9 cursor-pointer border-b border-neutral-8 last:border-0">
                        {p.description}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="text-[11px] text-neutral-5 mt-1.5">
                  {apiKey ? "Choose a safe, public location like a jeweller's office or bank lobby." : "Google Places not configured — free-text in dev."}
                </p>
              </div>
              {/* Date */}
              <div>
                <label className="flex items-center gap-2 text-sm font-semibold text-black mb-2">
                  <Calendar className="w-4 h-4 text-primary" />
                  Date
                </label>
                <input type="date" value={date} min={todayDate} onChange={(e) => setDate(e.target.value)} className="w-full bg-white border border-neutral-7 rounded-xl px-4 py-3 text-sm text-black focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all" />
              </div>
              {/* Time */}
              <div>
                <label className="flex items-center gap-2 text-sm font-semibold text-black mb-2">
                  <Clock className="w-4 h-4 text-primary" />
                  Time
                </label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {["10:00", "12:00", "14:00", "16:00", "17:00", "18:00", "19:00", "20:00"].map((t) => (
                    <button key={t} onClick={() => setTime(t)} className={`py-2.5 rounded-lg text-sm font-medium transition-all ${time === t ? "bg-primary text-white shadow-sm" : "bg-neutral-9 text-neutral-3 hover:bg-neutral-8"}`}>{t}</button>
                  ))}
                </div>
                <p className="text-[11px] text-neutral-5 mb-1">Or enter a custom time:</p>
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="w-full bg-white border border-neutral-7 rounded-xl px-4 py-2.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all" />
              </div>
            </div>
            {/* Footer */}
            <div className="px-6 py-4 border-t border-neutral-8 bg-neutral-9/50 flex gap-3">
              <button onClick={resetForm} className="flex-1 py-3 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-xl hover:bg-neutral-8 transition-colors">
                Cancel
              </button>
              <button
                disabled={saving || !canSubmit || (!!tx.disputeRaisedAt || tx.status === 'frozen')}
                onClick={async () => {
                  const readableDate = new Date(`${date}T${time}`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
                  const dateTimeStr = `${readableDate} at ${time}`;
                  setSaving(true);
                  await onUpdate({ meetupProposal: { location: locationText, dateTime: dateTimeStr, proposedBy: role, status: "pending" } });
                  setSaving(false);
                  resetForm();
                }}
                className="flex-1 py-3 text-sm font-semibold text-white bg-primary rounded-xl hover:bg-primary/90 disabled:opacity-40 transition-colors flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                {saving ? "Sending…" : "Send Proposal"}
              </button>
            </div>
          </div>
        </div>
      )}
      <Card title="Arrange Meetup" icon={MapPin}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-sm text-neutral-4">
            {isDeclined
              ? "Dealer declined. Please propose a new meetup slot."
              : "Propose a time and place to meet the dealer."}
          </p>
          <button
            disabled={(!!tx.disputeRaisedAt || tx.status === 'frozen')}
            onClick={() => setShowing(true)}
            className="bg-primary text-white text-sm font-semibold px-5 py-2 rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2 shrink-0 disabled:opacity-60"
          >
            <CalendarPlus size={14} />
            {isDeclined ? "Propose a New Meetup" : "Propose a Meeting"}
          </button>
        </div>
      </Card>
    </>
  );
}

function MeetupVerifyCard({
  role,
  tx,
  onUpdate,
  onDispute,
}: {
  role: Role;
  tx: Transaction;
  onUpdate: (data: Partial<Transaction>) => Promise<void>;
  onDispute: (origin?: DisputeOrigin) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [showAcceptConfirm, setShowAcceptConfirm] = useState(false);

  if (role === "seller") {
    return (
      <Card title="Verify Watch" icon={Shield}>
        <div className="flex items-center gap-2 p-4 bg-neutral-9 rounded-lg">
          <Clock size={18} className="text-accent-orange" />
          <p className="text-sm text-neutral-4">Waiting for dealer to verify the watch.</p>
        </div>
      </Card>
    );
  }

  return (
    <>
      {showAcceptConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-semibold text-black mb-2">Confirm handover is complete and watch is as described?</h2>
            <p className="text-sm text-neutral-4 mb-6">
              Accepting completes this transaction immediately.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                disabled={saving}
                onClick={() => setShowAcceptConfirm(false)}
                className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  const now = new Date().toISOString();
                  await onUpdate({ verifiedAt: now, status: "complete", completedAt: now });
                  setSaving(false);
                  setShowAcceptConfirm(false);
                }}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-success rounded-lg hover:bg-success/90 transition-colors disabled:opacity-50"
              >
                {saving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                Yes, Accept
              </button>
            </div>
          </div>
        </div>
      )}

      <Card title="Verify Watch" icon={Shield}>
        {tx.disputeRaisedAt && (
          <div className="bg-error/10 border border-error/20 rounded-lg p-3 mb-4">
            <p className="text-sm font-semibold text-error">Transaction is under dispute</p>
            <p className="text-[11px] text-neutral-5 mt-1">Completion is blocked while the dispute is active.</p>
          </div>
        )}
        <p className="text-sm text-neutral-4 mb-4">Inspect the watch in person, then accept or reject the handover.</p>
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            disabled={saving || (!!tx.disputeRaisedAt || tx.status === 'frozen')}
            onClick={() => setShowAcceptConfirm(true)}
            className="flex-1 bg-success text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-success/90 transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <CheckCircle size={16} />
            Accept
          </button>
          <button
            disabled={(!!tx.disputeRaisedAt || tx.status === 'frozen')}
            onClick={() => onDispute("verification")}
            className="flex-1 border border-error text-error text-sm font-semibold py-2.5 rounded-lg hover:bg-error/5 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <XCircle size={16} />
            Reject
          </button>
        </div>
      </Card>
    </>
  );
}

function DisputeWizardModal({
  open,
  onClose,
  onSubmitted,
  txId,
  role,
  endpoint,
  origin,
}: {
  open: boolean;
  onClose: () => void;
  onSubmitted: () => Promise<unknown>;
  txId: string;
  role: Role;
  endpoint: string;
  origin: DisputeOrigin;
}) {
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [disputeRef, setDisputeRef] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [issueCategory, setIssueCategory] = useState('');
  const [description, setDescription] = useState('');
  const [preferredOutcome, setPreferredOutcome] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    if (!open) {
      setStep(0);
      setSubmitting(false);
      setSubmitted(false);
      setDisputeRef('');
      setError(null);
      setIssueCategory('');
      setDescription('');
      setPreferredOutcome('');
      setAdditionalNotes('');
      setEvidenceFiles([]);
      setAgreed(false);
      return;
    }

    if (origin === "verification") {
      setIssueCategory("Watch doesn't match the listing description");
      setAdditionalNotes("Dispute initiated from the verification step.");
    }
    if (origin === "revised_price") {
      setIssueCategory("Disagreement over revised price");
      setAdditionalNotes("Dispute raised after rejecting the dealer's revised price proposal.");
    }
  }, [open, origin]);

  if (!open) return null;

  const canProceedStep0 =
    !!issueCategory.trim() && description.trim().length >= 20 && !!preferredOutcome;
  const canProceedStep1 = true;
  const canSubmit = agreed;

  const removeEvidence = (index: number) => {
    setEvidenceFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('issueCategory', issueCategory.trim());
      form.append('description', description.trim());
      const preferredLabel =
        DISPUTE_OUTCOME_OPTIONS.find((o) => o.value === preferredOutcome)?.label ??
        preferredOutcome;
      form.append('preferredOutcome', preferredLabel);
      if (additionalNotes.trim()) {
        form.append('additionalNotes', additionalNotes.trim());
      }
      for (const file of evidenceFiles) {
        form.append('evidence', file);
      }

      await api.post(`${endpoint}/${txId}/disputes`, form);
      await onSubmitted();
      setDisputeRef(generateDisputeRef());
      setSubmitted(true);
    } catch (e: unknown) {
      const message =
        typeof e === 'object' && e !== null && 'response' in e
          ? (e as { response?: { data?: { message?: string | string[] } } })
              .response?.data?.message
          : undefined;

      if (Array.isArray(message)) {
        setError(message.join(', '));
      } else if (typeof message === 'string') {
        setError(message);
      } else {
        setError('Unable to submit dispute. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 sm:p-8 text-center">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle size={32} className="text-primary" />
          </div>
          <h2 className="text-xl font-bold text-black mb-2">Dispute Filed Successfully</h2>
          <p className="text-sm text-neutral-4 mb-4">
            Your dispute reference: <span className="font-bold text-black">#{disputeRef}</span>
          </p>
          <div className="bg-neutral-9 rounded-lg p-4 mb-6 text-left space-y-2">
            <p className="text-sm text-neutral-3">
              Our support team will review your case and contact you within{' '}
              <span className="font-semibold text-black">2 business days</span> via email or phone.
            </p>
            <p className="text-sm text-neutral-4">
              You can track the status of your dispute from your transaction page.
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-full bg-primary text-white text-sm font-semibold py-3 rounded-lg hover:bg-primary/90 transition-colors"
          >
            Back to Transaction
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white w-full sm:max-w-2xl sm:rounded-2xl rounded-t-2xl shadow-2xl max-h-[95vh] sm:max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-7 shrink-0">
          <div>
            <h2 className="text-base font-bold text-black">Raise a Dispute</h2>
            <p className="text-[11px] text-neutral-5 mt-0.5">
              {role === 'seller' ? 'Seller' : 'Dealer'} submission
            </p>
          </div>
          <button disabled={submitting} onClick={onClose} className="p-1.5 rounded-lg hover:bg-neutral-8 transition-colors">
            <X size={18} className="text-neutral-4" />
          </button>
        </div>

        {origin === "verification" && (
          <div className="mx-5 mt-4 bg-accent-orange/10 border border-accent-orange/20 rounded-lg px-3 py-2">
            <p className="text-xs font-semibold text-accent-orange">Linked to verification step</p>
            <p className="text-[11px] text-neutral-5 mt-0.5">
              You opened this dispute via Reject during verification. Cancelling this wizard keeps verification unchanged.
            </p>
          </div>
        )}

        <div className="px-5 pt-4 pb-2 shrink-0">
          <div className="flex items-center justify-center gap-0">
            {DISPUTE_STEPS.map((s, i) => {
              const StepIcon = s.icon;
              const isActive = i === step;
              const isDone = i < step;
              return (
                <div key={s.label} className="flex items-center">
                  <div className="flex flex-col items-center gap-1 min-w-20">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                        isDone
                          ? 'bg-primary text-white'
                          : isActive
                            ? 'bg-primary text-white'
                            : 'border-2 border-neutral-6 text-neutral-5'
                      }`}
                    >
                      {isDone ? <CheckCircle size={16} /> : <StepIcon size={14} />}
                    </div>
                    <span className={`text-[10px] font-semibold ${isActive || isDone ? 'text-black' : 'text-neutral-5'}`}>
                      {s.label}
                    </span>
                  </div>
                  {i < DISPUTE_STEPS.length - 1 && (
                    <div className={`w-10 sm:w-16 h-0.5 mb-4 ${isDone ? 'bg-primary' : 'bg-neutral-7'}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {step === 0 && (
            <>
              <div>
                <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-1.5">
                  What&apos;s the issue?
                </label>
                <select
                  value={issueCategory}
                  onChange={(e) => setIssueCategory(e.target.value)}
                  className="w-full border border-neutral-7 rounded-lg px-3 py-2.5 text-sm text-black bg-white focus:outline-none focus:border-primary"
                >
                  <option value="">Select an issue...</option>
                  {DISPUTE_ISSUE_CATEGORIES.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-1.5">
                  Describe what happened
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Please provide as much detail as possible about the issue (min. 20 characters)..."
                  rows={4}
                  className="w-full border border-neutral-7 rounded-lg px-3 py-2.5 text-sm text-black placeholder:text-neutral-6 focus:outline-none focus:border-primary resize-none"
                />
                <p className={`text-[11px] mt-1 ${description.length >= 20 ? 'text-neutral-5' : 'text-error'}`}>
                  {description.length}/20 characters minimum
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-2">
                  What outcome would you prefer?
                </label>
                <div className="space-y-2">
                  {DISPUTE_OUTCOME_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() => setPreferredOutcome(opt.value)}
                      className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all text-left ${
                        preferredOutcome === opt.value
                          ? 'border-primary bg-primary/5'
                          : 'border-neutral-7 hover:border-neutral-5'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          preferredOutcome === opt.value ? 'border-primary' : 'border-neutral-5'
                        }`}
                      >
                        {preferredOutcome === opt.value && <div className="w-2 h-2 rounded-full bg-primary" />}
                      </div>
                      <span className="text-sm text-black">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-2">
                  Upload Evidence
                </label>
                <div className="border-2 border-dashed border-neutral-6 rounded-lg p-6 text-center">
                  <Upload size={28} className="text-neutral-5 mx-auto mb-2" />
                  <p className="text-sm text-neutral-4 mb-3">
                    Photos, screenshots, or documents to support your case
                  </p>
                  <label className="inline-flex items-center gap-2 bg-primary/10 text-primary text-sm font-semibold px-4 py-2 rounded-lg hover:bg-primary/15 transition-colors cursor-pointer">
                    <Camera size={16} />
                    Add Evidence
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => {
                        const files = Array.from(e.target.files ?? []);
                        if (files.length > 0) {
                          setEvidenceFiles((prev) => [...prev, ...files]);
                        }
                        e.currentTarget.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                {evidenceFiles.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {evidenceFiles.map((file, i) => (
                      <div key={`${file.name}-${i}`} className="flex items-center justify-between bg-neutral-9 rounded-lg px-3 py-2">
                        <div className="flex items-center gap-2">
                          <FileText size={14} className="text-primary" />
                          <span className="text-sm text-black">{file.name}</span>
                        </div>
                        <button onClick={() => removeEvidence(i)} className="p-1 rounded hover:bg-neutral-7 transition-colors">
                          <X size={14} className="text-neutral-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-1.5">
                  Additional Reference <span className="font-normal text-neutral-5">(optional)</span>
                </label>
                <textarea
                  value={additionalNotes}
                  onChange={(e) => setAdditionalNotes(e.target.value)}
                  rows={3}
                  placeholder="Order number, tracking ID, or other reference..."
                  className="w-full border border-neutral-7 rounded-lg px-3 py-2.5 text-sm text-black placeholder:text-neutral-6 focus:outline-none focus:border-primary"
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h3 className="text-sm font-bold text-black uppercase tracking-wide">Review Your Dispute</h3>
              <div className="bg-neutral-9 rounded-lg divide-y divide-neutral-7">
                <div className="p-4">
                  <p className="text-[11px] text-neutral-5 uppercase tracking-wide mb-1">Issue</p>
                  <p className="text-sm font-medium text-black">{issueCategory}</p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] text-neutral-5 uppercase tracking-wide mb-1">Description</p>
                  <p className="text-sm text-neutral-3 whitespace-pre-wrap">{description}</p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] text-neutral-5 uppercase tracking-wide mb-1">Preferred Outcome</p>
                  <p className="text-sm font-medium text-black">
                    {DISPUTE_OUTCOME_OPTIONS.find((o) => o.value === preferredOutcome)?.label ?? preferredOutcome}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] text-neutral-5 uppercase tracking-wide mb-1">Evidence</p>
                  <p className="text-sm text-neutral-3">{evidenceFiles.length} file(s) attached</p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] text-neutral-5 uppercase tracking-wide mb-1">Additional Notes</p>
                  <p className="text-sm text-neutral-3 whitespace-pre-wrap">{additionalNotes || 'None'}</p>
                </div>
              </div>

              <label className="flex items-start gap-3 mt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-neutral-6 text-primary focus:ring-primary/30"
                />
                <span className="text-sm text-neutral-4">
                  I confirm the information provided is accurate to the best of my knowledge.
                </span>
              </label>
            </>
          )}

          {error && (
            <div className="bg-error/10 border border-error/20 rounded-lg p-3">
              <p className="text-sm text-error">{error}</p>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-neutral-7 shrink-0 flex items-center justify-between gap-3">
          <button
            disabled={submitting || step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-neutral-4 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-40"
          >
            <ChevronLeft size={16} /> Back
          </button>

          {step < 2 ? (
            <button
              disabled={submitting || (step === 0 ? !canProceedStep0 : !canProceedStep1)}
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-40"
            >
              Next <ChevronRight size={16} />
            </button>
          ) : (
            <button
              disabled={submitting || !canSubmit}
              onClick={submit}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-40"
            >
              {submitting ? 'Submitting...' : 'Submit Dispute'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Sidebar ───────────────────────────────────────────────────────────────────

function Sidebar({
  tx,
  role,
  phases,
  displayPhase,
  events,
  onRaiseDispute,
  onNavigateMessages,
}: {
  tx: Transaction;
  role: Role;
  phases: { key: string; label: string }[];
  displayPhase: string;
  events: TransactionEvent[];
  onRaiseDispute: () => void;
  onNavigateMessages: () => void;
}) {
  const ci = phaseIndex(displayPhase, phases);
  const badgeClass = PHASE_BADGE[displayPhase] ?? "bg-neutral-7 text-neutral-4";
  const isDisputed = !!tx.disputeRaisedAt || tx.status === "disputed";
  const isFrozen = tx.status === 'frozen';
  const isCancelled = tx.status === 'cancelled';
  const statusLabel = isCancelled
    ? 'Cancelled'
    : isFrozen
      ? 'Paused'
      : isDisputed
        ? 'Disputed'
        : (phases[ci >= 0 ? ci : 0]?.label ?? displayPhase);
  const statusBadgeClass = isCancelled
    ? 'bg-error/10 text-error'
    : isFrozen
      ? 'bg-warning/10 text-warning'
      : isDisputed
        ? 'bg-error/10 text-error'
        : badgeClass;

  return (
    <div className="space-y-4">
      {/* Summary */}
      <Card>
        <h3 className="text-sm font-bold text-black uppercase tracking-wide mb-4">Transaction Summary</h3>
        <div className="space-y-3">
          {[
            { label: "Watch", value: `${tx.brand} ${tx.model}` },
            { label: "Amount", value: `£${(role === "dealer" ? tx.amount : txNet(tx.amount, tx.audience)).toLocaleString()}` },
            { label: "Seller", value: tx.sellerName },
            { label: "Dealer", value: tx.dealerName },
            {
              label: "Fulfilment",
              value: tx.fulfilmentMethod
                ? tx.fulfilmentMethod === "ship"
                  ? "Ship by Post"
                  : "Meet in Person"
                : "Not selected",
            },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between">
              <span className="text-xs text-neutral-5">{label}</span>
              <span className="text-xs font-semibold text-black text-right">{value}</span>
            </div>
          ))}
          <div className="flex justify-between items-center pt-1">
            <span className="text-xs text-neutral-5">Status</span>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${statusBadgeClass}`}>
              {statusLabel}
            </span>
          </div>
        </div>
      </Card>

      <Card>
        <h3 className="text-sm font-bold text-black uppercase tracking-wide mb-4">Actions</h3>
        <div className="space-y-2">
          <button
            onClick={onNavigateMessages}
            className="w-full flex items-center justify-center gap-2 bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors"
          >
            <MessageSquare size={16} />
            Message {role === "seller" ? "Dealer" : "Seller"}
          </button>
          <button
            disabled={isDisputed || isFrozen}
            onClick={onRaiseDispute}
            className="w-full flex items-center justify-center gap-2 bg-white text-error border border-error text-sm font-semibold py-2.5 rounded-lg hover:bg-error/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <AlertTriangle size={16} />
            {isDisputed ? "Dispute Active" : "Raise Dispute"}
          </button>
        </div>
      </Card>

      {/* Activity Log */}
      <Card>
        <h3 className="text-sm font-bold text-black uppercase tracking-wide mb-4">Activity Log</h3>
        <div className="space-y-3 max-h-72 overflow-y-scroll">
          {events.length === 0 ? (
            <p className="text-xs text-neutral-5">No events yet.</p>
          ) : (
            events.map((e) => (
              <div key={e.id} className="flex gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-black leading-snug">{e.description}</p>
                  <p className="text-[11px] text-neutral-5">
                    {e.actor !== "system" && <span className="capitalize">{e.actor} · </span>}
                    {formatDateTime(e.createdAt)}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function TransactionPage({
  initialTx,
  role,
  backHref,
  fetchEndpoint,
  eventsEndpoint,
}: {
  initialTx: Transaction;
  role: Role;
  backHref: string;
  fetchEndpoint: string;
  eventsEndpoint: string;
}) {
  const router = useRouter();
  const [tx, setTx] = useState<Transaction>(initialTx);
  const [events, setEvents] = useState<TransactionEvent[]>([]);
  const [showDisputeWizard, setShowDisputeWizard] = useState(false);
  const [disputeOrigin, setDisputeOrigin] = useState<DisputeOrigin>("general");
  const [updateError, setUpdateError] = useState("");

  const disputeEndpoint = role === "seller" ? "/auctions/transactions" : "/dealer/transactions";
  const revisedPriceEndpoint = role === "seller" ? "/auctions/transactions" : "/dealer/transactions";

  const refreshTransactionState = async (): Promise<Transaction> => {
    const [txRes, evRes] = await Promise.all([
      api.get<Transaction>(fetchEndpoint),
      api.get<TransactionEvent[]>(eventsEndpoint),
    ]);
    setTx(txRes.data);
    setEvents(evRes.data);
    return txRes.data;
  };

  useEffect(() => {
    api.get<TransactionEvent[]>(eventsEndpoint)
      .then((r) => setEvents(r.data))
      .catch(() => {});
  }, [eventsEndpoint]);

  const displayPhase = getDisplayPhase(tx);
  const phases = !tx.fulfilmentMethod
    ? PRE_FULFILMENT_PHASES
    : tx.fulfilmentMethod === "meetup"
      ? MEETUP_PHASES
      : SHIP_PHASES;
  const badgeClass = PHASE_BADGE[displayPhase] ?? "bg-neutral-7 text-neutral-4";
  const ci = phaseIndex(displayPhase, phases);
  const isDisputed = !!tx.disputeRaisedAt || tx.status === "disputed";
  const isFrozen = tx.status === 'frozen';
  const isCancelled = tx.status === 'cancelled';
  const statusLabel = isCancelled
    ? 'Cancelled'
    : isFrozen
      ? 'Paused'
      : isDisputed
        ? 'Disputed'
        : (phases[ci >= 0 ? ci : 0]?.label ?? displayPhase);
  const statusBadgeClass = isCancelled
    ? 'bg-error/10 text-error'
    : isFrozen
      ? 'bg-warning/10 text-warning'
      : isDisputed
        ? 'bg-error/10 text-error'
        : badgeClass;

  const handleUpdate = async (data: Partial<Transaction>) => {
    try {
      setUpdateError("");
      await api.patch(`/auctions/transactions/${tx.id}`, data);
      await refreshTransactionState();
    } catch {
      setUpdateError("Action failed. Please try again.");
    }
  };

  const handleDispute = (origin: DisputeOrigin = "general") => {
    if (tx.disputeRaisedAt) return;
    setDisputeOrigin(origin);
    setShowDisputeWizard(true);
  };

  const handleNavigateMessages = async () => {
    const otherUserId = role === "seller" ? tx.dealerId : tx.sellerId;
    if (!otherUserId) return;

    try {
      const { data } = await api.post<{ id: string }>(
        "/messages/conversations/ensure",
        { otherUserId },
      );
      const basePath = tx.audience === "dealers" || role === "dealer" ? "/dealer/messages" : "/seller/messages";
      router.push(`${basePath}?conv=${data.id}`);
    } catch {
      setUpdateError("Failed to open messages. Please try again.");
    }
  };

  const isShip = tx.fulfilmentMethod === "ship";
  const isMeetup = tx.fulfilmentMethod === "meetup";
  const effectiveStatus = tx.status === 'frozen' ? (tx.frozenFromStatus ?? 'pending') : tx.status;
  const status = effectiveStatus === "pending" ? "deal_agreed" : effectiveStatus;
  const isComplete = status === "complete";
  return (
    <div className="space-y-4 sm:space-y-5">
      {updateError && (
        <div className="rounded-xl border border-error/20 bg-error/5 px-5 py-3 text-sm text-error">
          {updateError}
        </div>
      )}
      {/* Header */}
      <div className="flex items-center gap-3 sm:gap-4">
        <Link href={backHref} className="p-2 rounded-lg hover:bg-neutral-8 transition-colors">
          <ArrowLeft size={20} className="text-neutral-4" />
        </Link>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-black">Transaction #{tx.id.slice(0, 8)}</h1>
            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide ${statusBadgeClass}`}>
              {statusLabel}
            </span>
          </div>
          <p className="text-sm text-neutral-5 mt-0.5">Created {formatDate(tx.createdAt)}</p>
        </div>
      </div>

      {/* Stepper — hidden for cancelled transactions */}
      {tx.status !== 'cancelled' && (
        <StatusStepper displayPhase={displayPhase} phases={phases} />
      )}

      {tx.status === 'cancelled' && (
        <div className="bg-error/5 border border-error/30 rounded-xl p-4 sm:p-5 flex items-start gap-3">
          <div className="w-9 h-9 bg-error/10 rounded-full flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle size={18} className="text-error" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-error">Transaction cancelled</h3>
            <p className="text-sm text-neutral-4 mt-0.5">
              {tx.cancellationReason === 'admin_cancelled'
                ? 'This transaction was cancelled by Luvore.'
                : 'This transaction was cancelled because the other party’s account suspension was not lifted within the grace window.'}
            </p>
          </div>
        </div>
      )}

      {tx.status === 'frozen' && (
        <div className="bg-warning/5 border border-warning/30 rounded-xl p-4 sm:p-5 flex items-start gap-3">
          <div className="w-9 h-9 bg-warning/10 rounded-full flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle size={18} className="text-warning" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-warning">Transaction paused</h3>
            <p className="text-sm text-neutral-4 mt-0.5">
              This transaction is paused while the other party is under review. No steps can be advanced until the review is resolved.
            </p>
          </div>
        </div>
      )}

      {tx.disputeRaisedAt && (
        <div className="bg-error/5 border border-error/20 rounded-xl p-4 sm:p-6">
          <div className="flex items-start gap-3 mb-4">
            <div className="w-10 h-10 bg-error/10 rounded-full flex items-center justify-center shrink-0">
              <AlertTriangle size={20} className="text-error" />
            </div>
            <div className="flex-1">
              <h3 className="text-base font-bold text-error">Dispute in Progress</h3>
              {tx.disputeReference && (
                <p className="text-sm text-neutral-4 mt-0.5">
                  Reference: <span className="font-semibold text-black">#{tx.disputeReference}</span>
                </p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-lg border border-neutral-7 divide-y divide-neutral-7 mb-4">
            {tx.disputeFiledBy && (
              <div className="px-4 py-3 flex justify-between">
                <span className="text-xs text-neutral-5">Filed by</span>
                <span className="text-xs font-semibold text-black capitalize">{tx.disputeFiledBy}</span>
              </div>
            )}
            {(tx.disputeFiledAt || tx.disputeRaisedAt) && (
              <div className="px-4 py-3 flex justify-between">
                <span className="text-xs text-neutral-5">Date filed</span>
                <span className="text-xs font-semibold text-black">
                  {formatDate(tx.disputeFiledAt ?? tx.disputeRaisedAt)}
                </span>
              </div>
            )}
            {tx.disputeReason && (
              <div className="px-4 py-3 flex justify-between">
                <span className="text-xs text-neutral-5">Issue</span>
                <span className="text-xs font-semibold text-black text-right max-w-[60%]">{tx.disputeReason}</span>
              </div>
            )}
            {tx.disputeOutcome && (
              <div className="px-4 py-3 flex justify-between">
                <span className="text-xs text-neutral-5">Preferred outcome</span>
                <span className="text-xs font-semibold text-black text-right max-w-[60%] capitalize">
                  {tx.disputeOutcome.replace(/_/g, " ")}
                </span>
              </div>
            )}
            {tx.disputeEvidence && tx.disputeEvidence.length > 0 && (
              <div className="px-4 py-3 flex justify-between">
                <span className="text-xs text-neutral-5">Evidence</span>
                <span className="text-xs font-semibold text-black">{tx.disputeEvidence.length} file(s)</span>
              </div>
            )}
            {tx.disputeDescription && (
              <div className="px-4 py-3">
                <p className="text-xs text-neutral-5 mb-1">Description</p>
                <p className="text-sm text-neutral-3">{tx.disputeDescription}</p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 bg-accent-orange/10 rounded-lg px-4 py-3">
            <MessageSquare size={16} className="text-accent-orange shrink-0" />
            <p className="text-sm text-neutral-3">
              Our support team is reviewing this case. You&apos;ll be contacted within 2 business days.
            </p>
          </div>
        </div>
      )}

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-4">
          <DealSummaryCard tx={tx} role={role} />

          {/* Fulfilment step */}
          {(status === "deal_agreed" || status === "fulfilment_selected") && (
            <FulfilmentCard role={role} tx={tx} onUpdate={handleUpdate} />
          )}

          {/* Seller-only: what to expect before shipping */}
          {role === "seller" && (status === "deal_agreed" || (isShip && status === "fulfilment_selected")) && (
            <div className="bg-primary/5 border border-primary/15 rounded-xl px-5 py-4">
              <p className="text-sm font-semibold text-black mb-1">What to expect</p>
              <p className="text-sm text-neutral-4">
                After your watch arrives, the dealer will verify it. Depending on its condition and details, they may propose a revised price. You&apos;ll be able to accept the revised price or, if you disagree, raise a dispute.
              </p>
            </div>
          )}

          {/* Ship path */}
          {isShip && (status === "fulfilment_selected" || status === "shipping" || status === "delivery") && (
            <ShippingCard
              role={role}
              tx={tx}
              onUpdate={handleUpdate}
              onMessage={handleNavigateMessages}
            />
          )}
          {isShip && status === "verification" && (
            <VerificationCard role={role} tx={tx} onUpdate={handleUpdate} onDispute={handleDispute} onRefresh={refreshTransactionState} revisedPriceEndpoint={revisedPriceEndpoint} />
          )}
          {isShip && status === "payment" && (
            <PaymentCard role={role} tx={tx} onUpdate={handleUpdate} />
          )}

          {/* Meetup path */}
          {isMeetup && status !== "deal_agreed" && status !== "complete" && (
            <>
              {(displayPhase === "arrange_meetup" || (displayPhase === "verify_watch" && tx.meetupDetails)) && (
                <MeetupCard role={role} tx={tx} onUpdate={handleUpdate} />
              )}
              {displayPhase === "verify_watch" && (
                <MeetupVerifyCard role={role} tx={tx} onUpdate={handleUpdate} onDispute={handleDispute} />
              )}
            </>
          )}

          {/* Before fulfilment is selected, show the message prompt for dealer */}
          {!tx.fulfilmentMethod && role === "dealer" && (
            <Card title="While You Wait" icon={MessageCircle}>
              <p className="text-sm text-neutral-4">The seller is selecting how to fulfil this transaction. Feel free to message them in the meantime.</p>
            </Card>
          )}

          {isComplete && (
            <>
              <CompleteCard />
              <CompletedTransactionSummaryCard tx={tx} role={role} />
            </>
          )}
        </div>

        {/* Right sidebar */}
        <div className="lg:col-span-1">
          <div className="sticky top-6">
            <Sidebar
              tx={tx}
              role={role}
              phases={phases}
              displayPhase={displayPhase}
              events={events}
              onRaiseDispute={handleDispute}
              onNavigateMessages={handleNavigateMessages}
            />
          </div>
        </div>
      </div>

      <DisputeWizardModal
        open={showDisputeWizard}
        onClose={() => setShowDisputeWizard(false)}
        onSubmitted={refreshTransactionState}
        txId={tx.id}
        role={role}
        endpoint={disputeEndpoint}
        origin={disputeOrigin}
      />
    </div>
  );
}
