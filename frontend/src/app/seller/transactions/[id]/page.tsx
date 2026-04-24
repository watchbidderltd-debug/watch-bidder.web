"use client";

import { useEffect, useState } from "react";
import { useParams, notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Watch,
  Check,
  Package,
  CreditCard,
  Truck,
  Shield,
  MessageSquare,
  AlertTriangle,
} from "lucide-react";
import api from "@/lib/api";

interface Transaction {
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
}

// ── Phase config ─────────────────────────────────────────────────────────────

const PHASES = [
  { key: "deal_agreed", label: "Deal Agreed" },
  { key: "fulfilment_selected", label: "Fulfilment" },
  { key: "payment", label: "Payment" },
  { key: "shipping", label: "Shipping" },
  { key: "verification", label: "Verification" },
  { key: "complete", label: "Complete" },
];

const PHASE_BADGE: Record<string, string> = {
  deal_agreed: "bg-primary/10 text-primary",
  fulfilment_selected: "bg-primary/10 text-primary",
  payment: "bg-accent-orange/10 text-accent-orange",
  shipping: "bg-accent-orange/10 text-accent-orange",
  verification: "bg-accent-orange/10 text-accent-orange",
  complete: "bg-success/15 text-success",
};

function phaseLabel(status: string) {
  return PHASES.find((p) => p.key === status)?.label ?? status;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// ── Sub-components ────────────────────────────────────────────────────────────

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
    <div
      className={`bg-white border border-neutral-7 rounded-xl p-4 sm:p-5 ${className}`}
    >
      {title && (
        <div className="flex items-center gap-2 mb-3">
          {Icon && <Icon size={16} className="text-primary" />}
          <h3 className="text-sm font-bold text-black tracking-wide uppercase">
            {title}
          </h3>
        </div>
      )}
      {children}
    </div>
  );
}

function StatusStepper({ status }: { status: string }) {
  const ci = PHASES.findIndex((p) => p.key === status);
  const current = ci >= 0 ? ci : 0;

  return (
    <div className="bg-white border border-neutral-7 rounded-xl px-4 sm:px-6 py-4 sm:py-6">
      {/* Desktop horizontal */}
      <div className="hidden md:flex items-center">
        {PHASES.map((phase, i) => {
          const completed = i < current;
          const active = i === current;
          return (
            <div
              key={phase.key}
              className="flex items-center flex-1 last:flex-none"
            >
              <div className="flex flex-col items-center gap-1.5 min-w-22.5">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                    completed
                      ? "bg-primary text-white"
                      : active
                        ? "bg-primary text-white animate-pulse"
                        : "border-2 border-neutral-6 text-neutral-5"
                  }`}
                >
                  {completed ? (
                    <Check size={16} />
                  ) : (
                    <span className="text-xs font-bold">{i + 1}</span>
                  )}
                </div>
                <span
                  className={`text-[11px] font-semibold text-center leading-tight ${
                    completed || active ? "text-black" : "text-neutral-5"
                  }`}
                >
                  {phase.label}
                </span>
              </div>
              {i < PHASES.length - 1 && (
                <div
                  className={`flex-1 h-0.5 mx-1 ${i < current ? "bg-primary" : "bg-neutral-7"}`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Mobile vertical */}
      <div className="md:hidden flex flex-col gap-0">
        {PHASES.map((phase, i) => {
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
                  {completed ? (
                    <Check size={14} />
                  ) : (
                    <span className="text-[10px] font-bold">{i + 1}</span>
                  )}
                </div>
                {i < PHASES.length - 1 && (
                  <div
                    className={`w-0.5 h-6 my-1 ${i < current ? "bg-primary" : "bg-neutral-7"}`}
                  />
                )}
              </div>
              <p
                className={`text-sm font-semibold pt-1 ${completed || active ? "text-black" : "text-neutral-5"}`}
              >
                {phase.label}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DealSummaryCard({ tx }: { tx: Transaction }) {
  const watchName = `${tx.brand} ${tx.model}${tx.reference ? " " + tx.reference : ""}`;

  return (
    <Card title="Deal Summary" icon={Package}>
      <div className="flex flex-col sm:flex-row gap-4 sm:gap-5">
        <div className="relative w-full sm:w-28 h-28 rounded-lg bg-neutral-8 overflow-hidden shrink-0">
          {tx.photos[0] ? (
            <Image
              src={tx.photos[0]}
              alt={watchName}
              fill
              className="object-contain"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <Watch size={32} className="text-neutral-5" />
            </div>
          )}
        </div>
        <div className="flex-1 space-y-2">
          <h4 className="text-base font-bold text-black">{watchName}</h4>
          <p className="text-sm text-neutral-4">Accepted Bid</p>
          <p className="text-xl font-extrabold text-black">
            £{tx.amount.toLocaleString()}
          </p>
          <div className="flex flex-wrap gap-4 sm:gap-6 pt-1">
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wide">
                Date Agreed
              </p>
              <p className="text-sm font-semibold text-black">
                {formatDate(tx.createdAt)}
              </p>
            </div>
            <div>
              <Link
                href={`/seller/listings/${tx.auctionId}`}
                className="text-xs font-semibold text-primary hover:underline"
              >
                View Listing →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

function NextStepsCard() {
  return (
    <Card title="Next Steps" icon={CreditCard}>
      <div className="space-y-3">
        {[
          {
            icon: Truck,
            title: "Select Fulfilment",
            desc: "Agree with the dealer whether to ship the watch or meet in person.",
          },
          {
            icon: CreditCard,
            title: "Receive Payment",
            desc: "The dealer will transfer the agreed amount directly to you.",
          },
          {
            icon: Shield,
            title: "Verify & Complete",
            desc: "Confirm receipt and verify the watch to close the transaction.",
          },
        ].map(({ icon: Icon, title, desc }) => (
          <div
            key={title}
            className="flex items-start gap-3 p-3 rounded-lg border border-neutral-7"
          >
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Icon size={14} className="text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-black">{title}</p>
              <p className="text-xs text-neutral-4 mt-0.5">{desc}</p>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Sidebar({ tx }: { tx: Transaction }) {
  const badgeClass = PHASE_BADGE[tx.status] ?? "bg-neutral-7 text-neutral-4";

  return (
    <div className="space-y-4">
      {/* Transaction Summary */}
      <Card>
        <h3 className="text-sm font-bold text-black uppercase tracking-wide mb-4">
          Transaction Summary
        </h3>
        <div className="space-y-3">
          {[
            {
              label: "Watch",
              value: `${tx.brand} ${tx.model}`,
            },
            {
              label: "Amount",
              value: `£${tx.amount.toLocaleString()}`,
            },
            {
              label: "Date",
              value: formatDate(tx.createdAt),
            },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between">
              <span className="text-xs text-neutral-5">{label}</span>
              <span className="text-xs font-semibold text-black text-right">
                {value}
              </span>
            </div>
          ))}
          <div className="flex justify-between items-center pt-1">
            <span className="text-xs text-neutral-5">Status</span>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${badgeClass}`}
            >
              {phaseLabel(tx.status)}
            </span>
          </div>
        </div>
      </Card>

      {/* Actions */}
      <Card>
        <h3 className="text-sm font-bold text-black uppercase tracking-wide mb-4">
          Actions
        </h3>
        <div className="space-y-2">
          <button className="w-full flex items-center justify-center gap-2 bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors">
            <MessageSquare size={16} />
            Message Dealer
          </button>
          <button className="w-full flex items-center justify-center gap-2 bg-white text-error border border-error text-sm font-semibold py-2.5 rounded-lg hover:bg-error/5 transition-colors">
            <AlertTriangle size={16} />
            Raise Dispute
          </button>
        </div>
      </Card>

      {/* Activity Log */}
      <Card>
        <h3 className="text-sm font-bold text-black uppercase tracking-wide mb-4">
          Activity Log
        </h3>
        <div className="space-y-3">
          <div className="flex gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
            <div>
              <p className="text-xs font-medium text-black leading-snug">
                Deal agreed between both parties
              </p>
              <p className="text-[11px] text-neutral-5">
                {formatDate(tx.createdAt)}
              </p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function SellerTransactionPage() {
  const { id } = useParams<{ id: string }>();
  const [tx, setTx] = useState<Transaction | null>(null);
  const [notFound404, setNotFound404] = useState(false);

  useEffect(() => {
    api
      .get<Transaction>(`/auctions/transactions/${id}`)
      .then((res) => setTx(res.data))
      .catch((err) => {
        if (err?.response?.status === 404) setNotFound404(true);
      });
  }, [id]);

  if (notFound404) notFound();

  if (!tx) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const displayPhase = tx.status === "pending" ? "deal_agreed" : tx.status;
  const badgeClass =
    PHASE_BADGE[displayPhase] ?? "bg-neutral-7 text-neutral-4";

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 sm:gap-4">
          <Link
            href="/seller/dashboard"
            className="p-2 rounded-lg hover:bg-neutral-8 transition-colors"
          >
            <ArrowLeft size={20} className="text-neutral-4" />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-black">
                Transaction #{tx.id.slice(0, 8)}
              </h1>
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide ${badgeClass}`}
              >
                {phaseLabel(displayPhase)}
              </span>
            </div>
            <p className="text-sm text-neutral-5 mt-0.5">
              Created {formatDate(tx.createdAt)}
            </p>
          </div>
        </div>
      </div>

      {/* Stepper */}
      <StatusStepper status={displayPhase} />

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          <DealSummaryCard tx={tx} />
          <NextStepsCard />
        </div>
        <div className="lg:col-span-1">
          <div className="sticky top-6">
            <Sidebar tx={tx} />
          </div>
        </div>
      </div>
    </div>
  );
}
