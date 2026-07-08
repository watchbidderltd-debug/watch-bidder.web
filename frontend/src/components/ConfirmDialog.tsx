'use client';

import { useEffect } from 'react';

// Generic confirm dialog for consequential actions. Distinct from the admin
// ConfirmModal (which is bound to a fixed set of dealer-admin variants) — this
// one takes free-form title/message/labels so any feature can reuse it. Closes
// on backdrop click or Escape; the confirm button shows a busy label while the
// action runs.
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  confirmingLabel,
  loading = false,
  tone = 'primary',
  icon,
  iconBg,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel: string;
  confirmingLabel?: string;
  loading?: boolean;
  tone?: 'primary' | 'danger';
  icon?: React.ReactNode;
  iconBg?: string;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const confirmClass =
    tone === 'danger'
      ? 'bg-error hover:bg-error/90'
      : 'bg-primary hover:bg-primary/90';
  const resolvedIconBg =
    iconBg ?? (tone === 'danger' ? 'bg-error/10' : 'bg-primary/10');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/40"
        onClick={() => !loading && onCancel()}
      />
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl font-montserrat">
        {icon && (
          <div
            className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full ${resolvedIconBg}`}
          >
            {icon}
          </div>
        )}

        <h2 className="mb-2 text-lg font-semibold text-black">{title}</h2>
        <p className="text-sm text-neutral-4 mb-6">{message}</p>

        {error && (
          <div className="mb-4 rounded-lg border border-error/30 bg-error/5 px-3 py-2.5 text-sm text-error">
            {error}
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
            className={`flex-1 rounded-lg py-2.5 text-sm font-medium text-white transition-colors disabled:opacity-50 ${confirmClass}`}
          >
            {loading ? (confirmingLabel ?? confirmLabel) : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
