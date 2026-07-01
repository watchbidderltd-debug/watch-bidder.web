"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, MessageSquare, AlertTriangle, MessageCircle } from "lucide-react";
import api from "@/lib/api";
import type { Transaction, TransactionEvent, Role, DisputeOrigin } from "./types";
import {
  SHIP_PHASES,
  MEETUP_PHASES,
  PRE_FULFILMENT_PHASES,
  PHASE_BADGE,
} from "./constants";
import { phaseIndex, getDisplayPhase, formatDate } from "./utils";
import { DisputeWizardModal } from "./dispute/DisputeWizardModal";
import { Card } from "./common/Card";
import { CompleteCard } from "./complete/CompleteCard";
import { CompletedTransactionSummaryCard } from "./complete/CompletedTransactionSummaryCard";
import { Sidebar } from "./common/Sidebar";
import { MeetupVerifyCard } from "./meetup/MeetupVerifyCard";
import { DealSummaryCard } from "./common/DealSummaryCard";
import { StatusStepper } from "./common/StatusStepper";
import { FulfilmentCard } from "./fulfilment/FulfilmentCard";
import { PaymentCard } from "./payment/PaymentCard";
import { ShippingCard } from "./shipping/ShippingCard";
import { VerificationCard } from "./verification/VerificationCard";
import { MeetupCard } from "./meetup/MeetupCard";

export type { Transaction, TransactionEvent, Role };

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
          {role === "seller" && (
            <Link
              href={`/seller/dealers/${tx.dealerId}`}
              className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline mt-1"
            >
              View {tx.dealerName}&apos;s profile
            </Link>
          )}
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
