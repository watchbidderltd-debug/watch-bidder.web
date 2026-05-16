"use client";

import { AlertTriangle, CheckCircle, ShieldCheck, ShieldOff, Ban } from 'lucide-react';

type Variant = 'approve' | 'reject' | 'grant-free-access' | 'revoke-free-access' | 'suspend' | 'unsuspend';

interface Props {
  open: boolean;
  variant: Variant;
  businessName: string;
  loading: boolean;
  warning?: React.ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

const CONFIG: Record<
  Variant,
  {
    iconBg: string;
    icon: React.ReactNode;
    title: string;
    message: (name: string) => React.ReactNode;
    confirmLabel: string;
    confirmingLabel: string;
    confirmClass: string;
  }
> = {
  approve: {
    iconBg: 'bg-success/10',
    icon: <CheckCircle className="h-6 w-6 text-success" />,
    title: 'Approve application?',
    message: (name) => (
      <>
        Approving <strong className="text-black">{name}</strong> will grant
        them full dealer access and send them a confirmation email.
      </>
    ),
    confirmLabel: 'Approve',
    confirmingLabel: 'Approving…',
    confirmClass: 'bg-success hover:bg-success/90',
  },
  reject: {
    iconBg: 'bg-error/10',
    icon: <AlertTriangle className="h-6 w-6 text-error" />,
    title: 'Reject application?',
    message: (name) => (
      <>
        Rejecting <strong className="text-black">{name}</strong> will deny
        their application and notify them by email.
      </>
    ),
    confirmLabel: 'Reject',
    confirmingLabel: 'Rejecting…',
    confirmClass: 'bg-error hover:bg-error/90',
  },
  'grant-free-access': {
    iconBg: 'bg-violet-100',
    icon: <ShieldCheck className="h-6 w-6 text-violet-700" />,
    title: 'Grant free access?',
    message: (name) => (
      <>
        Grant free access to{' '}
        <strong className="text-black">{name}</strong>? They will not be
        billed.
      </>
    ),
    confirmLabel: 'Grant',
    confirmingLabel: 'Saving…',
    confirmClass: 'bg-violet-600 hover:bg-violet-700',
  },
  'revoke-free-access': {
    iconBg: 'bg-warning/10',
    icon: <ShieldOff className="h-6 w-6 text-warning" />,
    title: 'Revoke free access?',
    message: (name) => (
      <>
        Revoke free access for{' '}
        <strong className="text-black">{name}</strong>? This dealer will be
        required to subscribe.
      </>
    ),
    confirmLabel: 'Revoke',
    confirmingLabel: 'Saving…',
    confirmClass: 'bg-warning hover:bg-warning/90',
  },
  suspend: {
    iconBg: 'bg-error/10',
    icon: <Ban className="h-6 w-6 text-error" />,
    title: 'Suspend dealer?',
    message: (name) => (
      <>
        Suspending <strong className="text-black">{name}</strong> will
        immediately invalidate their sessions, freeze all active auctions,
        bids, and transactions, and lock them out of sign-in.
      </>
    ),
    confirmLabel: 'Suspend',
    confirmingLabel: 'Suspending…',
    confirmClass: 'bg-error hover:bg-error/90',
  },
  unsuspend: {
    iconBg: 'bg-success/10',
    icon: <ShieldCheck className="h-6 w-6 text-success" />,
    title: 'Lift suspension?',
    message: (name) => (
      <>
        Lifting the suspension for{' '}
        <strong className="text-black">{name}</strong> will restore their
        access and unfreeze all paused auctions, bids, and transactions.
      </>
    ),
    confirmLabel: 'Lift suspension',
    confirmingLabel: 'Lifting…',
    confirmClass: 'bg-success hover:bg-success/90',
  },
};

export default function ConfirmModal({
  open,
  variant,
  businessName,
  loading,
  warning,
  onConfirm,
  onCancel,
}: Props) {
  if (!open) return null;

  const c = CONFIG[variant];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onCancel} />
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl font-montserrat">

        <div className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full ${c.iconBg}`}>
          {c.icon}
        </div>

        <h2 className="mb-2 text-lg font-semibold text-black">{c.title}</h2>
        <p className={`text-sm text-neutral-4 ${warning ? 'mb-3' : 'mb-6'}`}>
          {c.message(businessName)}
        </p>

        {warning && (
          <div className="mb-6 rounded-lg border border-warning/30 bg-warning/5 px-3 py-2.5 text-sm text-warning">
            {warning}
          </div>
        )}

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
            className={`flex-1 rounded-lg py-2.5 text-sm font-medium text-white transition-colors disabled:opacity-50 ${c.confirmClass}`}
          >
            {loading ? c.confirmingLabel : c.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
