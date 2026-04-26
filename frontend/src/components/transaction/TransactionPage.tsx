"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Watch,
  Check,
  CheckCircle,
  XCircle,
  Circle,
  Clock,
  Package,
  MapPin,
  CreditCard,
  Shield,
  MessageSquare,
  AlertTriangle,
  Truck,
  CalendarPlus,
  MessageCircle,
  Calendar,
  Send,
  X,
} from "lucide-react";
import api from "@/lib/api";

// ── Types ─────────────────────────────────────────────────────────────────────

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
  shippedAt: string | null;
  deliveredAt: string | null;
  meetupProposal: {
    location: string;
    dateTime: string;
    proposedBy: string;
    status: string;
  } | null;
  meetupDetails: { location: string; dateTime: string } | null;
  verifiedAt: string | null;
  completedAt: string | null;
  autoAcceptedAt: string | null;
  disputeRaisedAt: string | null;
  fulfilmentShip: boolean;
  fulfilmentMeetup: boolean;
}

export interface TransactionEvent {
  id: string;
  event: string;
  actor: string;
  description: string;
  createdAt: string;
}

export type Role = "seller" | "dealer";

// ── Phase config ──────────────────────────────────────────────────────────────

const SHIP_PHASES = [
  { key: "deal_agreed", label: "Deal Agreed" },
  { key: "fulfilment_selected", label: "Fulfilment" },
  { key: "payment", label: "Payment" },
  { key: "shipping", label: "Shipping" },
  { key: "delivery", label: "Delivery" },
  { key: "verification", label: "Verification" },
  { key: "complete", label: "Complete" },
];

const MEETUP_PHASES = [
  { key: "deal_agreed", label: "Deal Agreed" },
  { key: "fulfilment_selected", label: "Fulfilment" },
  { key: "arrange_meetup", label: "Arrange Meetup" },
  { key: "verify_watch", label: "Verify & Complete" },
];

const PRE_FULFILMENT_PHASES = [
  { key: "deal_agreed", label: "Deal Agreed" },
  { key: "fulfilment_selected", label: "Fulfilment Selected" },
];

const PHASE_BADGE: Record<string, string> = {
  deal_agreed: "bg-primary/10 text-primary",
  fulfilment_selected: "bg-primary/10 text-primary",
  payment: "bg-accent-orange/10 text-accent-orange",
  shipping: "bg-accent-orange/10 text-accent-orange",
  delivery: "bg-accent-orange/10 text-accent-orange",
  verification: "bg-accent-orange/10 text-accent-orange",
  arrange_meetup: "bg-accent-orange/10 text-accent-orange",
  verify_watch: "bg-accent-orange/10 text-accent-orange",
  complete: "bg-success/15 text-success",
};

const CARRIERS = ["Royal Mail", "DPD", "DHL", "UPS", "Other"];

const CARRIER_TRACKING_URL: Record<string, (n: string) => string> = {
  "Royal Mail": (n) => `https://www.royalmail.com/track-your-item#/tracking-results/${n}`,
  DPD: (n) => `https://track.dpd.co.uk/search?reference=${n}`,
  DHL: (n) => `https://www.dhl.com/en/express/tracking.html?AWB=${n}`,
  UPS: (n) => `https://www.ups.com/track?tracknum=${n}`,
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function phaseIndex(
  key: string,
  phases: { key: string; label: string }[],
): number {
  return phases.findIndex((p) => p.key === key);
}

function getDisplayPhase(tx: Transaction): string {
  const s = tx.status;
  // Deal Agreed is always complete — show Fulfilment Selected as the active next step
  if (s === "pending" || s === "deal_agreed") return "fulfilment_selected";
  if (tx.fulfilmentMethod !== "meetup") return s === "fulfilment_selected" ? "payment" : s;
  if (s === "fulfilment_selected") return tx.meetupDetails ? "verify_watch" : "arrange_meetup";
  if (s === "shipping" || s === "delivery") return tx.meetupDetails ? "verify_watch" : "arrange_meetup";
  if (s === "verification") return "verify_watch";
  if (s === "complete") return tx.fulfilmentMethod === "meetup" ? "verify_watch" : "complete";
  return s;
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(dateStr: string | null) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getMeetupEventDate(dateTime: string | null) {
  if (!dateTime) return "—";
  const parsed = new Date(dateTime);
  if (Number.isNaN(parsed.getTime())) return dateTime;
  return parsed.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ── Card wrapper ──────────────────────────────────────────────────────────────

function Card({
  title,
  icon: Icon,
  children,
  className = "",
}: {
  title?: string;
  icon?: React.ElementType;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white border border-neutral-7 rounded-xl p-4 sm:p-5 ${className}`}>
      {title && (
        <div className="flex items-center gap-2 mb-3">
          {Icon && <Icon size={16} className="text-primary" />}
          <h3 className="text-sm font-bold text-black tracking-wide uppercase">{title}</h3>
        </div>
      )}
      {children}
    </div>
  );
}

// ── Stepper ───────────────────────────────────────────────────────────────────

function StatusStepper({
  displayPhase,
  phases,
}: {
  displayPhase: string;
  phases: { key: string; label: string }[];
}) {
  const ci = phaseIndex(displayPhase, phases);
  const current = ci >= 0 ? ci : 0;

  return (
    <div className="bg-white border border-neutral-7 rounded-xl px-4 sm:px-6 py-4 sm:py-6">
      {/* Desktop */}
      <div className="hidden md:flex items-center">
        {phases.map((phase, i) => {
          const completed = i < current;
          const active = i === current;
          return (
            <div key={phase.key} className="flex items-center flex-1 last:flex-none">
              <div className="flex flex-col items-center gap-1.5 min-w-20">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                    completed
                      ? "bg-primary text-white"
                      : active
                        ? "bg-primary text-white animate-pulse"
                        : "border-2 border-neutral-6 text-neutral-5"
                  }`}
                >
                  {completed ? <Check size={16} /> : <span className="text-xs font-bold">{i + 1}</span>}
                </div>
                <span className={`text-[11px] font-semibold text-center leading-tight ${completed || active ? "text-black" : "text-neutral-5"}`}>
                  {phase.label}
                </span>
              </div>
              {i < phases.length - 1 && (
                <div className={`flex-1 h-0.5 mx-1 ${i < current ? "bg-primary" : "bg-neutral-7"}`} />
              )}
            </div>
          );
        })}
      </div>
      {/* Mobile */}
      <div className="md:hidden flex flex-col gap-0">
        {phases.map((phase, i) => {
          const completed = i < current;
          const active = i === current;
          return (
            <div key={phase.key} className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                    completed
                      ? "bg-primary text-white"
                      : active
                        ? "bg-primary text-white animate-pulse"
                        : "border-2 border-neutral-6 text-neutral-5"
                  }`}
                >
                  {completed ? <Check size={14} /> : <span className="text-[10px] font-bold">{i + 1}</span>}
                </div>
                {i < phases.length - 1 && (
                  <div className={`w-0.5 h-6 my-1 ${i < current ? "bg-primary" : "bg-neutral-7"}`} />
                )}
              </div>
              <p className={`text-sm font-semibold pt-1 ${completed || active ? "text-black" : "text-neutral-5"}`}>
                {phase.label}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Step cards ────────────────────────────────────────────────────────────────

function DealSummaryCard({ tx, role }: { tx: Transaction; role: Role }) {
  const watchName = `${tx.brand} ${tx.model}${tx.reference ? " " + tx.reference : ""}`;
  const otherPartyLabel = role === "seller" ? "Dealer" : "Seller";
  const otherPartyName = role === "seller" ? tx.dealerName : tx.sellerName;

  return (
    <Card title="Deal Summary" icon={Package}>
      <div className="flex flex-col sm:flex-row gap-4 sm:gap-5">
        <div className="relative w-full sm:w-28 h-28 rounded-lg bg-neutral-8 overflow-hidden shrink-0">
          {tx.photos[0] ? (
            <Image src={tx.photos[0]} alt={watchName} fill className="object-contain" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <Watch size={32} className="text-neutral-5" />
            </div>
          )}
        </div>
        <div className="flex-1 space-y-1">
          <h4 className="text-base font-bold text-black">{watchName}</h4>
          <p className="text-sm text-neutral-4">Accepted Bid</p>
          <p className="text-xl font-extrabold text-black">£{tx.amount.toLocaleString()}</p>
          <div className="flex flex-wrap gap-4 sm:gap-6 pt-1">
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wide">{otherPartyLabel}</p>
              <p className="text-sm font-semibold text-black">{otherPartyName}</p>
            </div>
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wide">Date Agreed</p>
              <p className="text-sm font-semibold text-black">{formatDate(tx.createdAt)}</p>
            </div>
            {role === "seller" && (
              <div className="flex items-end">
                <Link href={`/seller/listings/${tx.auctionId}`} className="text-xs font-semibold text-primary hover:underline">
                  View Listing →
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

function FulfilmentCard({
  role,
  tx,
  onUpdate,
}: {
  role: Role;
  tx: Transaction;
  onUpdate: (data: Partial<Transaction>) => Promise<void>;
}) {
  const availableOptions = (["ship", "meetup"] as const).filter(
    (opt) => opt === "ship" ? tx.fulfilmentShip : tx.fulfilmentMeetup,
  );
  const [selected, setSelected] = useState<"ship" | "meetup">(
    availableOptions[0] ?? "ship",
  );
  const [saving, setSaving] = useState(false);
  const method = tx.fulfilmentMethod;

  if (role === "dealer") {
    return (
      <Card title="Fulfilment Method" icon={Truck}>
        {method ? (
          <div className="flex items-center gap-3 p-4 bg-neutral-9 rounded-lg">
            {method === "ship" ? <Truck size={20} className="text-primary" /> : <MapPin size={20} className="text-primary" />}
            <div>
              <p className="text-sm font-semibold text-black">{method === "ship" ? "Ship by Post" : "Meet in Person"}</p>
              <p className="text-xs text-neutral-5">Selected by seller</p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-neutral-5">Waiting for seller to select fulfilment method…</p>
        )}
      </Card>
    );
  }

  if (method) {
    return (
      <Card title="Fulfilment Method" icon={Truck}>
        <div className="flex items-center gap-3">
          {method === "ship" ? <Truck size={18} className="text-primary" /> : <MapPin size={18} className="text-primary" />}
          <span className="text-sm font-semibold text-black">{method === "ship" ? "Ship by Post" : "Meet in Person"}</span>
          <CheckCircle size={16} className="text-success ml-auto" />
        </div>
      </Card>
    );
  }

  return (
    <Card title="Fulfilment Method" icon={Truck}>
      <p className="text-sm text-neutral-4 mb-4">Choose how you&apos;d like to fulfil this transaction.</p>
      <div className={`grid gap-3 mb-4 ${availableOptions.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
        {availableOptions.map((opt) => (
          <button
            key={opt}
            onClick={() => setSelected(opt)}
            className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all ${
              selected === opt ? "border-primary bg-primary/5" : "border-neutral-7 hover:border-neutral-5"
            }`}
          >
            {opt === "ship" ? (
              <Truck size={24} className={selected === opt ? "text-primary" : "text-neutral-5"} />
            ) : (
              <MapPin size={24} className={selected === opt ? "text-primary" : "text-neutral-5"} />
            )}
            <span className="text-sm font-semibold text-black">{opt === "ship" ? "Ship by Post" : "Meet in Person"}</span>
            <span className="text-[11px] text-neutral-5">{opt === "ship" ? "Send via tracked courier" : "Arrange a meetup"}</span>
          </button>
        ))}
      </div>
      <button
        disabled={saving}
        onClick={async () => {
          setSaving(true);
          await onUpdate({
            fulfilmentMethod: selected,
            status: "fulfilment_selected",
          });
          setSaving(false);
        }}
        className="w-full bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-60"
      >
        {saving ? "Saving…" : "Confirm Fulfilment Method"}
      </button>
    </Card>
  );
}

function PaymentCard({
  role,
  tx,
  onUpdate,
}: {
  role: Role;
  tx: Transaction;
  onUpdate: (data: Partial<Transaction>) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [showSentConfirm, setShowSentConfirm] = useState(false);
  const [showReceivedConfirm, setShowReceivedConfirm] = useState(false);
  const sent = tx.paymentStatus === "sent" || tx.paymentStatus === "received";
  const received = tx.paymentStatus === "received";

  return (
    <>
      {/* Dealer: confirm payment sent */}
      {showSentConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-semibold text-black mb-2">Confirm payment sent?</h2>
            <p className="text-sm text-neutral-4 mb-4">
              Confirm you have transferred{" "}
              <span className="font-semibold text-black">£{tx.amount.toLocaleString()}</span>{" "}
              to the seller. This cannot be undone.
            </p>
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
              <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />
              <p className="text-sm text-amber-700">Only confirm if you have already sent the payment.</p>
            </div>
            <div className="flex gap-3 justify-end">
              <button disabled={saving} onClick={() => setShowSentConfirm(false)} className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50">
                Cancel
              </button>
              <button
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  await onUpdate({ paymentStatus: "sent", status: "payment" });
                  setSaving(false);
                  setShowSentConfirm(false);
                }}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {saving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                Yes, Payment Sent
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Seller: confirm payment received */}
      {showReceivedConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-semibold text-black mb-2">Confirm payment received?</h2>
            <p className="text-sm text-neutral-4 mb-4">
              Confirm you have received{" "}
              <span className="font-semibold text-black">£{tx.amount.toLocaleString()}</span>{" "}
              from the dealer. This will advance the transaction to Shipping.
            </p>
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
              <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />
              <p className="text-sm text-amber-700">Only confirm once the funds have arrived in your account.</p>
            </div>
            <div className="flex gap-3 justify-end">
              <button disabled={saving} onClick={() => setShowReceivedConfirm(false)} className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50">
                Cancel
              </button>
              <button
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  await onUpdate({ paymentStatus: "received", status: "shipping" });
                  setSaving(false);
                  setShowReceivedConfirm(false);
                }}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {saving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                Yes, Payment Received
              </button>
            </div>
          </div>
        </div>
      )}

      <Card title="Payment" icon={CreditCard}>
        <div className="bg-neutral-9 rounded-lg p-4 mb-4">
          <p className="text-sm text-neutral-3">
            Transfer <span className="font-bold text-black">£{tx.amount.toLocaleString()}</span> to the seller&apos;s bank account via direct bank transfer.
          </p>
          <p className="text-xs text-neutral-5 mt-1">Escrow is not used. Payment is made directly between parties.</p>
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-lg border border-neutral-7">
            <div className="flex items-center gap-2">
              {sent ? <CheckCircle size={18} className="text-success" /> : <Circle size={18} className="text-neutral-6" />}
              <span className={`text-sm font-medium ${sent ? "text-success" : "text-neutral-4"}`}>Payment Sent</span>
            </div>
            {role === "dealer" && !sent && (
              <button onClick={() => setShowSentConfirm(true)} className="text-xs font-semibold bg-primary text-white px-4 py-1.5 rounded-md hover:bg-primary/90 transition-colors">
                Mark Payment as Sent
              </button>
            )}
            {role === "seller" && !sent && <span className="text-xs text-neutral-5">Waiting for dealer...</span>}
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg border border-neutral-7">
            <div className="flex items-center gap-2">
              {received ? <CheckCircle size={18} className="text-success" /> : <Circle size={18} className="text-neutral-6" />}
              <span className={`text-sm font-medium ${received ? "text-success" : "text-neutral-4"}`}>Payment Received</span>
            </div>
            {role === "seller" && sent && !received && (
              <button onClick={() => setShowReceivedConfirm(true)} className="text-xs font-semibold bg-primary text-white px-4 py-1.5 rounded-md hover:bg-primary/90 transition-colors">
                Confirm Payment Received
              </button>
            )}
            {role === "dealer" && sent && !received && <span className="text-xs text-neutral-5">Waiting for seller confirmation...</span>}
            {!sent && <span className="text-xs text-neutral-5">Pending payment</span>}
          </div>
        </div>
      </Card>
    </>
  );
}

function ShippingCard({
  role,
  tx,
  onUpdate,
}: {
  role: Role;
  tx: Transaction;
  onUpdate: (data: Partial<Transaction>) => Promise<void>;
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
          disabled={saving || !trackingNum.trim()}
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
            {trackingForm}
          </>
        ) : (
          <div className="text-center py-4">
            <div className="w-10 h-10 bg-neutral-9 rounded-full flex items-center justify-center mx-auto mb-3">
              <Truck size={20} className="text-neutral-5" />
            </div>
            <p className="text-sm font-medium text-black mb-1">Waiting for the seller to ship</p>
            <p className="text-xs text-neutral-4 mb-4">The seller will submit tracking details once the item has been dispatched.</p>
            <button className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary/80 transition-colors">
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
                    disabled={saving}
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
              onClick={() => setShowDeliveryConfirm(true)}
              className="w-full bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors"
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

function useVerificationCountdown(deliveredAt: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  if (!deliveredAt) return null;
  const deadline = new Date(deliveredAt).getTime() + 48 * 60 * 60 * 1000;
  const remaining = deadline - now;
  if (remaining <= 0) return { hours: 0, minutes: 0 };
  const hours = Math.floor(remaining / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  return { hours, minutes };
}

function VerificationCard({
  role,
  tx,
  onUpdate,
  onDispute,
}: {
  role: Role;
  tx: Transaction;
  onUpdate: (data: Partial<Transaction>) => Promise<void>;
  onDispute: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [showAcceptConfirm, setShowAcceptConfirm] = useState(false);
  const countdown = useVerificationCountdown(tx.deliveredAt);

  if (role === "seller") {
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

  return (
    <>
      {showAcceptConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-semibold text-black mb-2">Confirm watch is as described?</h2>
            <p className="text-sm text-neutral-4 mb-6">
              Accepting completes the transaction. This action cannot be undone.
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
      <Card title="Verification" icon={Shield}>
        <p className="text-sm text-neutral-4 mb-4">Verify your watch has been received and authenticated.</p>
        {countdown !== null && (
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
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => setShowAcceptConfirm(true)}
            className="flex-1 bg-success text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-success/90 transition-colors flex items-center justify-center gap-2"
          >
            <CheckCircle size={16} />
            Accept — Watch received and verified
          </button>
          <button
            onClick={onDispute}
            className="flex-1 bg-white text-error border border-error text-sm font-semibold py-2.5 rounded-lg hover:bg-error/5 transition-colors flex items-center justify-center gap-2"
          >
            <XCircle size={16} />
            Reject — Issue with watch
          </button>
        </div>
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
                  disabled={saving}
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
                  disabled={saving}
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
                disabled={saving}
                onClick={() => setShowAcceptConfirm(true)}
                className="bg-success text-white text-xs font-semibold px-4 py-2 rounded-lg hover:bg-success/90 transition-colors flex items-center gap-1.5 disabled:opacity-60"
              >
                <CheckCircle size={14} /> Accept
              </button>
              <button
                disabled={saving}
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
                disabled={saving || !canSubmit}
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
            onClick={() => setShowing(true)}
            className="bg-primary text-white text-sm font-semibold px-5 py-2 rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2 shrink-0"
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
  onUpdate,
  onDispute,
}: {
  role: Role;
  onUpdate: (data: Partial<Transaction>) => Promise<void>;
  onDispute: () => void;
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
        <p className="text-sm text-neutral-4 mb-4">Inspect the watch in person, then accept or reject the handover.</p>
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            disabled={saving}
            onClick={() => setShowAcceptConfirm(true)}
            className="flex-1 bg-success text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-success/90 transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <CheckCircle size={16} />
            Accept
          </button>
          <button
            onClick={onDispute}
            className="flex-1 border border-error text-error text-sm font-semibold py-2.5 rounded-lg hover:bg-error/5 transition-colors flex items-center justify-center gap-2"
          >
            <XCircle size={16} />
            Reject
          </button>
        </div>
      </Card>
    </>
  );
}

function CompleteCard() {
  return (
    <div className="bg-success/20 border border-success/30 rounded-xl p-6 flex items-center gap-4">
      <div className="w-12 h-12 bg-success rounded-full flex items-center justify-center shrink-0">
        <Check size={24} className="text-white" />
      </div>
      <div>
        <h3 className="text-lg font-bold text-black">Transaction Complete!</h3>
        <p className="text-sm text-neutral-4">Both parties have confirmed. This deal is finalised.</p>
      </div>
    </div>
  );
}

function CompletedTransactionSummaryCard({
  tx,
  role,
}: {
  tx: Transaction;
  role: Role;
}) {
  const otherPartyLabel = role === "seller" ? "Dealer" : "Seller";
  const otherPartyName = role === "seller" ? tx.dealerName : tx.sellerName;
  const fulfilmentLabel =
    tx.fulfilmentMethod === "meetup" ? "Meet in Person" : "Ship by Post";
  const paymentDate = tx.shippedAt; // payment confirmed just before shipping
  const fulfilmentEvent =
    tx.fulfilmentMethod === "meetup"
      ? getMeetupEventDate(tx.meetupDetails?.dateTime ?? null)
      : formatDate(tx.shippedAt);

  return (
    <Card title="Final Transaction Summary" icon={CheckCircle}>
      <p className="text-sm text-neutral-4 mb-4">
        This transaction is complete and now read-only.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-neutral-9 rounded-lg px-3 py-2.5">
          <p className="text-[11px] text-neutral-5 uppercase tracking-wide">Watch</p>
          <p className="text-sm font-semibold text-black">
            {tx.brand} {tx.model}
            {tx.reference ? ` ${tx.reference}` : ""}
          </p>
        </div>
        <div className="bg-neutral-9 rounded-lg px-3 py-2.5">
          <p className="text-[11px] text-neutral-5 uppercase tracking-wide">Final Amount</p>
          <p className="text-sm font-semibold text-black">£{tx.amount.toLocaleString()}</p>
        </div>
        <div className="bg-neutral-9 rounded-lg px-3 py-2.5">
          <p className="text-[11px] text-neutral-5 uppercase tracking-wide">Fulfilment Method</p>
          <p className="text-sm font-semibold text-black">{fulfilmentLabel}</p>
        </div>
        <div className="bg-neutral-9 rounded-lg px-3 py-2.5">
          <p className="text-[11px] text-neutral-5 uppercase tracking-wide">{otherPartyLabel}</p>
          <p className="text-sm font-semibold text-black">{otherPartyName}</p>
        </div>
      </div>

      <div className="mt-4 border border-neutral-7 rounded-lg divide-y divide-neutral-7">
        {[
          { label: "Deal Agreed", value: formatDate(tx.createdAt) },
          { label: "Payment", value: formatDate(paymentDate) },
          {
            label: tx.fulfilmentMethod === "meetup" ? "Meetup" : "Shipped",
            value: fulfilmentEvent,
          },
          { label: "Completed", value: formatDate(tx.completedAt) },
        ].map((row) => (
          <div key={row.label} className="flex items-center justify-between px-3 py-2.5">
            <span className="text-xs text-neutral-5">{row.label}</span>
            <span className="text-xs font-semibold text-black">{row.value}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

// ── Sidebar ───────────────────────────────────────────────────────────────────

function Sidebar({
  tx,
  role,
  phases,
  displayPhase,
  readOnly,
  events,
}: {
  tx: Transaction;
  role: Role;
  phases: { key: string; label: string }[];
  displayPhase: string;
  readOnly: boolean;
  events: TransactionEvent[];
}) {
  const ci = phaseIndex(displayPhase, phases);
  const badgeClass = PHASE_BADGE[displayPhase] ?? "bg-neutral-7 text-neutral-4";

  return (
    <div className="space-y-4">
      {/* Summary */}
      <Card>
        <h3 className="text-sm font-bold text-black uppercase tracking-wide mb-4">Transaction Summary</h3>
        <div className="space-y-3">
          {[
            { label: "Watch", value: `${tx.brand} ${tx.model}` },
            { label: "Amount", value: `£${tx.amount.toLocaleString()}` },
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
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${badgeClass}`}>
              {phases[ci >= 0 ? ci : 0]?.label ?? displayPhase}
            </span>
          </div>
        </div>
      </Card>

      {!readOnly && (
        <Card>
          <h3 className="text-sm font-bold text-black uppercase tracking-wide mb-4">Actions</h3>
          <div className="space-y-2">
            <button className="w-full flex items-center justify-center gap-2 bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors">
              <MessageSquare size={16} />
              Message {role === "seller" ? "Dealer" : "Seller"}
            </button>
            <button className="w-full flex items-center justify-center gap-2 bg-white text-error border border-error text-sm font-semibold py-2.5 rounded-lg hover:bg-error/5 transition-colors">
              <AlertTriangle size={16} />
              Raise Dispute
            </button>
          </div>
        </Card>
      )}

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
  const [tx, setTx] = useState<Transaction>(initialTx);
  const [events, setEvents] = useState<TransactionEvent[]>([]);

  useEffect(() => {
    api.get<TransactionEvent[]>(eventsEndpoint).then((r) => setEvents(r.data)).catch(() => {});
  }, [eventsEndpoint]);

  const displayPhase = getDisplayPhase(tx);
  const phases = !tx.fulfilmentMethod
    ? PRE_FULFILMENT_PHASES
    : tx.fulfilmentMethod === "meetup"
      ? MEETUP_PHASES
      : SHIP_PHASES;
  const badgeClass = PHASE_BADGE[displayPhase] ?? "bg-neutral-7 text-neutral-4";
  const ci = phaseIndex(displayPhase, phases);

  const handleUpdate = async (data: Partial<Transaction>) => {
    await api.patch(`/auctions/transactions/${tx.id}`, data);
    const [txRes, evRes] = await Promise.all([
      api.get<Transaction>(fetchEndpoint),
      api.get<TransactionEvent[]>(eventsEndpoint),
    ]);
    setTx(txRes.data);
    setEvents(evRes.data);
  };

  const handleDispute = () => {
    // ticket #30
    alert("Dispute wizard coming soon.");
  };

  const isShip = tx.fulfilmentMethod === "ship";
  const isMeetup = tx.fulfilmentMethod === "meetup";
  const status = tx.status === "pending" ? "deal_agreed" : tx.status;
  const isComplete = status === "complete";

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3 sm:gap-4">
        <Link href={backHref} className="p-2 rounded-lg hover:bg-neutral-8 transition-colors">
          <ArrowLeft size={20} className="text-neutral-4" />
        </Link>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-black">Transaction #{tx.id.slice(0, 8)}</h1>
            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide ${badgeClass}`}>
              {phases[ci >= 0 ? ci : 0]?.label ?? displayPhase}
            </span>
          </div>
          <p className="text-sm text-neutral-5 mt-0.5">Created {formatDate(tx.createdAt)}</p>
        </div>
      </div>

      {/* Stepper */}
      <StatusStepper displayPhase={displayPhase} phases={phases} />

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-4">
          <DealSummaryCard tx={tx} role={role} />

          {/* Fulfilment step */}
          {(status === "deal_agreed" || status === "fulfilment_selected") && (
            <FulfilmentCard role={role} tx={tx} onUpdate={handleUpdate} />
          )}

          {/* Ship path */}
          {isShip && (status === "fulfilment_selected" || status === "payment") && (
            <PaymentCard role={role} tx={tx} onUpdate={handleUpdate} />
          )}
          {isShip && (status === "shipping" || status === "delivery") && (
            <ShippingCard role={role} tx={tx} onUpdate={handleUpdate} />
          )}
          {isShip && status === "verification" && (
            <VerificationCard role={role} tx={tx} onUpdate={handleUpdate} onDispute={handleDispute} />
          )}

          {/* Meetup path */}
          {isMeetup && status !== "deal_agreed" && status !== "complete" && (
            <>
              {(displayPhase === "arrange_meetup" || (displayPhase === "verify_watch" && tx.meetupDetails)) && (
                <MeetupCard role={role} tx={tx} onUpdate={handleUpdate} />
              )}
              {displayPhase === "verify_watch" && (
                <MeetupVerifyCard role={role} onUpdate={handleUpdate} onDispute={handleDispute} />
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
              readOnly={isComplete}
              events={events}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
