'use client';

import { useState } from 'react';
import { Shield, Clock, CheckCircle, XCircle } from 'lucide-react';
import type { Transaction, Role, DisputeOrigin } from '../types';
import { txNet } from '../utils';
import { Card } from '../common/Card';
import { RevisedPriceModal } from './RevisedPriceModal';
import { useVerificationCountdown } from './useVerificationCountdown';
import api from '@/lib/api';

export function VerificationCard({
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
  const hasPendingProposal = proposal?.status === 'pending';

  if (role === 'seller') {
    if (!hasPendingProposal) {
      return (
        <Card title="Verification" icon={Shield}>
          <div className="text-center py-4">
            <div className="w-10 h-10 bg-neutral-9 rounded-full flex items-center justify-center mx-auto mb-3">
              <Clock size={20} className="text-neutral-5" />
            </div>
            <p className="text-sm font-medium text-black mb-1">
              Waiting for the dealer to verify
            </p>
            <p className="text-xs text-neutral-4">
              The dealer has 48 hours to inspect and confirm the watch. You&apos;ll
              be notified once they respond.
            </p>
          </div>
        </Card>
      );
    }

    const netOriginal = txNet(tx.amount, tx.audience);
    const netRevised = txNet(proposal!.amount, tx.audience);
    const diff = netRevised - netOriginal;
    const diffSign = diff >= 0 ? '+' : '−';
    const diffAbs = Math.abs(diff);

    return (
      <>
        {showAcceptConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
            <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
              <h2 className="text-lg font-semibold text-black mb-2">
                Accept revised price?
              </h2>
              <p className="text-sm text-neutral-4 mb-4">
                You are agreeing to receive{' '}
                <span className="font-bold text-black">
                  £{netRevised.toLocaleString()}
                </span>{' '}
                instead of the original{' '}
                <span className="font-semibold">£{netOriginal.toLocaleString()}</span>
                . The transaction will advance to payment at the revised amount.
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
                    try {
                      await api.post(
                        `${revisedPriceEndpoint}/${tx.id}/revised-price/accept`,
                      );
                      await onRefresh();
                    } catch (err: unknown) {
                      await onRefresh();
                      if (
                        (err as { response?: { status?: number } })?.response
                          ?.status !== 400
                      )
                        throw err;
                    } finally {
                      setSaving(false);
                      setShowAcceptConfirm(false);
                    }
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-success rounded-lg hover:bg-success/90 transition-colors disabled:opacity-50"
                >
                  {saving && (
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  )}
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
                  <p className="text-[11px] text-neutral-5 uppercase tracking-wide">
                    Original
                  </p>
                  <p className="text-lg font-semibold text-neutral-4 line-through">
                    £{netOriginal.toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-neutral-5 uppercase tracking-wide">
                    Revised
                  </p>
                  <p className="text-2xl font-bold text-black">
                    £{netRevised.toLocaleString()}
                  </p>
                </div>
              </div>
              <p
                className={`text-sm font-semibold ${diff >= 0 ? 'text-success' : 'text-error'}`}
              >
                {diffSign} £{diffAbs.toLocaleString()} ({diffSign}
                {Math.abs(Math.round((diff / netOriginal) * 100))}%)
              </p>
            </div>

            {/* Reason */}
            <div>
              <p className="text-xs font-semibold text-neutral-4 uppercase tracking-wide mb-1">
                Dealer&apos;s reason
              </p>
              <p className="text-sm text-neutral-3">{proposal!.reason}</p>
            </div>

            {/* Photos */}
            {proposal!.photoUrls.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-neutral-4 uppercase tracking-wide mb-2">
                  Photos
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {proposal!.photoUrls.map((url, i) => (
                    <a
                      key={i}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block aspect-square rounded-lg overflow-hidden border border-neutral-7 hover:opacity-90 transition-opacity"
                    >
                      <img
                        src={url}
                        alt={`Evidence ${i + 1}`}
                        className="w-full h-full object-cover"
                      />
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
                    await api.post(
                      `${revisedPriceEndpoint}/${tx.id}/revised-price/reject`,
                    );
                    await onRefresh();
                  } catch (err: unknown) {
                    await onRefresh();
                    if (
                      (err as { response?: { status?: number } })?.response
                        ?.status !== 400
                    )
                      throw err;
                  } finally {
                    setRejecting(false);
                  }
                }}
                className="w-full bg-white text-error border border-error text-sm font-semibold py-2.5 rounded-lg hover:bg-error/5 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {rejecting && (
                  <span className="w-3.5 h-3.5 border-2 border-error border-t-transparent rounded-full animate-spin" />
                )}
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
            <h2 className="text-lg font-semibold text-black mb-2">
              Confirm watch is as described?
            </h2>
            <p className="text-sm text-neutral-4 mb-6">
              Accepting will advance the transaction to the payment step.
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
                  await onUpdate({ verifiedAt: now, status: 'payment' });
                  setSaving(false);
                  setShowAcceptConfirm(false);
                }}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-success rounded-lg hover:bg-success/90 transition-colors disabled:opacity-50"
              >
                {saving && (
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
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
        <p className="text-sm text-neutral-4 mb-4">
          Verify your watch has been received and authenticated.
        </p>
        {tx.disputeRaisedAt && (
          <div className="bg-error/10 border border-error/20 rounded-lg p-4 mb-4">
            <p className="text-sm font-semibold text-error">
              Verification paused due to dispute
            </p>
            <p className="text-[11px] text-neutral-5 mt-1">
              The verification timer is paused while a dispute is active.
            </p>
          </div>
        )}
        {hasPendingProposal && (
          <div className="bg-accent-orange/10 border border-accent-orange/20 rounded-lg p-4 mb-4">
            <p className="text-sm font-semibold text-accent-orange mb-1">
              Revised price sent — awaiting seller response
            </p>
            <p className="text-lg font-bold text-black">
              £{proposal!.amount.toLocaleString()}
            </p>
            <p className="text-sm text-neutral-4 mt-0.5">{proposal!.reason}</p>
            <p className="text-[11px] text-neutral-5 mt-2">
              The 48-hour timer is paused while the proposal is outstanding.
            </p>
          </div>
        )}
        {countdown !== null && !tx.disputeRaisedAt && !hasPendingProposal && (
          <div className="bg-accent-orange/10 rounded-lg p-4 mb-4 flex items-center gap-3">
            <Clock size={18} className="text-accent-orange" />
            <div>
              <p className="text-sm font-semibold text-accent-orange">
                {countdown.hours}h {countdown.minutes}m remaining
              </p>
              <p className="text-[11px] text-neutral-5">
                You have 48 hours to verify. Auto-accepted after timeout.
              </p>
            </div>
          </div>
        )}
        {hasPendingProposal ? (
          <button
            disabled={withdrawing}
            onClick={async () => {
              setWithdrawing(true);
              try {
                await api.delete(
                  `${revisedPriceEndpoint}/${tx.id}/revised-price`,
                );
                await onRefresh();
              } catch (err: unknown) {
                await onRefresh();
                if (
                  (err as { response?: { status?: number } })?.response
                    ?.status !== 400
                )
                  throw err;
              } finally {
                setWithdrawing(false);
              }
            }}
            className="w-full border border-neutral-6 text-neutral-3 text-sm font-semibold py-2.5 rounded-lg hover:bg-neutral-9 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {withdrawing && (
              <span className="w-3.5 h-3.5 border-2 border-neutral-4 border-t-transparent rounded-full animate-spin" />
            )}
            Withdraw Proposal
          </button>
        ) : (
          <div className="flex flex-col gap-3">
            <button
              disabled={!!tx.disputeRaisedAt || tx.status === 'frozen'}
              onClick={() => setShowAcceptConfirm(true)}
              className="w-full bg-success text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-success/90 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <CheckCircle size={16} />
              Accept — Watch received and verified
            </button>
            <button
              disabled={!!tx.disputeRaisedAt || tx.status === 'frozen'}
              onClick={() => setShowProposalModal(true)}
              className="w-full bg-white border border-primary text-primary text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/5 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              Propose Revised Price
            </button>
            <button
              disabled={!!tx.disputeRaisedAt || tx.status === 'frozen'}
              onClick={() => onDispute('verification')}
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
