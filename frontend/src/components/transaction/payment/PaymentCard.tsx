'use client';

import { useState } from 'react';
import {
  CreditCard,
  CheckCircle,
  Circle,
  AlertTriangle,
} from 'lucide-react';
import type { Transaction, Role } from '../types';
import { txNet } from '../utils';
import { Card } from '../common/Card';

export function PaymentCard({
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
  const sent = tx.paymentStatus === 'sent' || tx.paymentStatus === 'received';
  const received = tx.paymentStatus === 'received';

  return (
    <>
      {/* Dealer: confirm payment sent */}
      {showSentConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-semibold text-black mb-2">
              Confirm payment sent?
            </h2>
            <p className="text-sm text-neutral-4 mb-4">
              Confirm you have transferred{' '}
              <span className="font-semibold text-black">
                £{txNet(tx.amount, tx.audience).toLocaleString()}
              </span>{' '}
              to the seller. This cannot be undone.
            </p>
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
              <AlertTriangle
                size={16}
                className="text-amber-500 shrink-0 mt-0.5"
              />
              <p className="text-sm text-amber-700">
                Only confirm if you have already sent the payment.
              </p>
            </div>
            <div className="flex gap-3 justify-end">
              <button
                disabled={saving}
                onClick={() => setShowSentConfirm(false)}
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
                  await onUpdate({ paymentStatus: 'sent' });
                  setSaving(false);
                  setShowSentConfirm(false);
                }}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {saving && (
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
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
            <h2 className="text-lg font-semibold text-black mb-2">
              Confirm payment received?
            </h2>
            <p className="text-sm text-neutral-4 mb-4">
              Confirm you have received{' '}
              <span className="font-semibold text-black">
                £{txNet(tx.amount, tx.audience).toLocaleString()}
              </span>{' '}
              from the dealer. This will complete the transaction.
            </p>
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
              <AlertTriangle
                size={16}
                className="text-amber-500 shrink-0 mt-0.5"
              />
              <p className="text-sm text-amber-700">
                Only confirm once the funds have arrived in your account.
              </p>
            </div>
            <div className="flex gap-3 justify-end">
              <button
                disabled={saving}
                onClick={() => setShowReceivedConfirm(false)}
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
                    paymentStatus: 'received',
                    status: 'complete',
                    completedAt: new Date().toISOString(),
                  });
                  setSaving(false);
                  setShowReceivedConfirm(false);
                }}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {saving && (
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                Yes, Payment Received
              </button>
            </div>
          </div>
        </div>
      )}

      <Card title="Payment" icon={CreditCard}>
        <div className="bg-neutral-9 rounded-lg p-4 mb-4">
          {role === 'dealer' ? (
            <>
              <p className="text-sm text-neutral-3">
                Transfer{' '}
                <span className="font-bold text-black">
                  £{txNet(tx.amount, tx.audience).toLocaleString()}
                </span>{' '}
                to the seller&apos;s bank account via direct bank transfer.
              </p>
              <p className="text-xs text-neutral-5 mt-1">
                Escrow is not used. Payment is made directly between parties.
              </p>
            </>
          ) : (
            <p className="text-sm text-neutral-3">
              Waiting for the dealer to transfer{' '}
              <span className="font-bold text-black">
                £{txNet(tx.amount, tx.audience).toLocaleString()}
              </span>{' '}
              to your bank account.
            </p>
          )}
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-lg border border-neutral-7">
            <div className="flex items-center gap-2">
              {sent ? (
                <CheckCircle size={18} className="text-success" />
              ) : (
                <Circle size={18} className="text-neutral-6" />
              )}
              <span
                className={`text-sm font-medium ${sent ? 'text-success' : 'text-neutral-4'}`}
              >
                Payment Sent
              </span>
            </div>
            {role === 'dealer' && !sent && (
              <button
                disabled={!!tx.disputeRaisedAt || tx.status === 'frozen'}
                onClick={() => setShowSentConfirm(true)}
                className="text-xs font-semibold bg-primary text-white px-4 py-1.5 rounded-md hover:bg-primary/90 transition-colors disabled:opacity-60"
              >
                Mark Payment as Sent
              </button>
            )}
            {role === 'seller' && !sent && (
              <span className="text-xs text-neutral-5">
                Waiting for dealer...
              </span>
            )}
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg border border-neutral-7">
            <div className="flex items-center gap-2">
              {received ? (
                <CheckCircle size={18} className="text-success" />
              ) : (
                <Circle size={18} className="text-neutral-6" />
              )}
              <span
                className={`text-sm font-medium ${received ? 'text-success' : 'text-neutral-4'}`}
              >
                Payment Received
              </span>
            </div>
            {role === 'seller' && sent && !received && (
              <button
                disabled={!!tx.disputeRaisedAt || tx.status === 'frozen'}
                onClick={() => setShowReceivedConfirm(true)}
                className="text-xs font-semibold bg-primary text-white px-4 py-1.5 rounded-md hover:bg-primary/90 transition-colors disabled:opacity-60"
              >
                Confirm Payment Received
              </button>
            )}
            {role === 'dealer' && sent && !received && (
              <span className="text-xs text-neutral-5">
                Waiting for seller confirmation...
              </span>
            )}
            {!sent && (
              <span className="text-xs text-neutral-5">Pending payment</span>
            )}
          </div>
        </div>
      </Card>
    </>
  );
}
