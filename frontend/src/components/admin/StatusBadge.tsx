const config: Record<string, { dot: string; text: string; label: string }> = {
  pending:              { dot: 'bg-warning',   text: 'text-warning',   label: 'PENDING' },
  approved:             { dot: 'bg-success',   text: 'text-success',   label: 'APPROVED' },
  rejected:             { dot: 'bg-error',     text: 'text-error',     label: 'REJECTED' },
  active:               { dot: 'bg-success',   text: 'text-success',   label: 'ACTIVE' },
  ended:                { dot: 'bg-neutral-4', text: 'text-neutral-4', label: 'ENDED' },
  sold:                 { dot: 'bg-success',   text: 'text-success',   label: 'SOLD' },
  deal_agreed:          { dot: 'bg-primary',   text: 'text-primary',   label: 'DEAL AGREED' },
  fulfilment_selected:  { dot: 'bg-primary',   text: 'text-primary',   label: 'FULFILMENT' },
  shipping:             { dot: 'bg-primary',   text: 'text-primary',   label: 'SHIPPING' },
  delivery:             { dot: 'bg-primary',   text: 'text-primary',   label: 'DELIVERY' },
  verification:         { dot: 'bg-warning',   text: 'text-warning',   label: 'VERIFYING' },
  payment:              { dot: 'bg-warning',   text: 'text-warning',   label: 'PAYMENT' },
  complete:             { dot: 'bg-success',   text: 'text-success',   label: 'COMPLETED' },
  cancelled:            { dot: 'bg-error',     text: 'text-error',     label: 'CANCELLED' },
  frozen:               { dot: 'bg-neutral-4', text: 'text-neutral-4', label: 'FROZEN' },
  open:                 { dot: 'bg-warning',   text: 'text-warning',   label: 'OPEN' },
  resolved:             { dot: 'bg-success',   text: 'text-success',   label: 'RESOLVED' },
  won:                  { dot: 'bg-success',   text: 'text-success',   label: 'WON' },
  lost:                 { dot: 'bg-neutral-4', text: 'text-neutral-4', label: 'LOST' },
  withdrawn:            { dot: 'bg-neutral-4', text: 'text-neutral-4', label: 'WITHDRAWN' },
};

export default function StatusBadge({ status }: { status: string }) {
  const c = config[status?.toLowerCase()] ?? {
    dot: 'bg-neutral-4',
    text: 'text-neutral-4',
    label: (status ?? '').replace(/_/g, ' ').toUpperCase() || 'UNKNOWN',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold font-montserrat tracking-wide rounded-full ${c.text}`}
      style={{ backgroundColor: 'color-mix(in srgb, currentColor 10%, transparent)' }}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
      {c.label}
    </span>
  );
}
