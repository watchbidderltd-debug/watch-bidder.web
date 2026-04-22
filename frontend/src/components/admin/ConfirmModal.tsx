"use client";

import { AlertTriangle, CheckCircle } from 'lucide-react';

interface Props {
  open: boolean;
  variant: 'approve' | 'reject';
  businessName: string;
  loading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  open,
  variant,
  businessName,
  loading,
  onConfirm,
  onCancel,
}: Props) {
  if (!open) return null;

  const isApprove = variant === 'approve';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onCancel} />
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl font-montserrat">

        <div className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full ${
          isApprove ? 'bg-success/10' : 'bg-error/10'
        }`}>
          {isApprove
            ? <CheckCircle className="h-6 w-6 text-success" />
            : <AlertTriangle className="h-6 w-6 text-error" />
          }
        </div>

        <h2 className="mb-2 text-lg font-semibold text-black">
          {isApprove ? 'Approve application?' : 'Reject application?'}
        </h2>
        <p className="mb-6 text-sm text-neutral-4">
          {isApprove
            ? <>Approving <strong className="text-black">{businessName}</strong> will grant them full dealer access and send them a confirmation email.</>
            : <>Rejecting <strong className="text-black">{businessName}</strong> will deny their application and notify them by email.</>
          }
        </p>

        <div className="flex gap-3">
          <button
            onClick={onCancel}
            disabled={loading}
            className="flex-1 rounded-lg border border-neutral-7 py-2.5 text-sm font-medium text-neutral-2 transition-colors hover:bg-neutral-9 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`flex-1 rounded-lg py-2.5 text-sm font-medium text-white transition-colors disabled:opacity-50 ${
              isApprove
                ? 'bg-success hover:bg-success/90'
                : 'bg-error hover:bg-error/90'
            }`}
          >
            {loading
              ? (isApprove ? 'Approving…' : 'Rejecting…')
              : (isApprove ? 'Approve' : 'Reject')
            }
          </button>
        </div>
      </div>
    </div>
  );
}
