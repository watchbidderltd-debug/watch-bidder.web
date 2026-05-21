'use client';

import { useState } from 'react';
import { Shield, Clock, CheckCircle, XCircle } from 'lucide-react';
import type { Transaction, Role, DisputeOrigin } from '../types';
import { Card } from '../common/Card';

export function MeetupVerifyCard({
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

  if (role === 'seller') {
    return (
      <Card title="Verify Watch" icon={Shield}>
        <div className="flex items-center gap-2 p-4 bg-neutral-9 rounded-lg">
          <Clock size={18} className="text-accent-orange" />
          <p className="text-sm text-neutral-4">
            Waiting for dealer to verify the watch.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <>
      {showAcceptConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-semibold text-black mb-2">
              Confirm handover is complete and watch is as described?
            </h2>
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
                  await onUpdate({
                    verifiedAt: now,
                    status: 'complete',
                    completedAt: now,
                  });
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

      <Card title="Verify Watch" icon={Shield}>
        {tx.disputeRaisedAt && (
          <div className="bg-error/10 border border-error/20 rounded-lg p-3 mb-4">
            <p className="text-sm font-semibold text-error">
              Transaction is under dispute
            </p>
            <p className="text-[11px] text-neutral-5 mt-1">
              Completion is blocked while the dispute is active.
            </p>
          </div>
        )}
        <p className="text-sm text-neutral-4 mb-4">
          Inspect the watch in person, then accept or reject the handover.
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            disabled={
              saving || !!tx.disputeRaisedAt || tx.status === 'frozen'
            }
            onClick={() => setShowAcceptConfirm(true)}
            className="flex-1 bg-success text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-success/90 transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <CheckCircle size={16} />
            Accept
          </button>
          <button
            disabled={!!tx.disputeRaisedAt || tx.status === 'frozen'}
            onClick={() => onDispute('verification')}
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
