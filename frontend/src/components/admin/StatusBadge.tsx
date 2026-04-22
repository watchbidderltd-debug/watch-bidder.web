const config: Record<string, { dot: string; text: string; label: string }> = {
  pending:  { dot: 'bg-warning',  text: 'text-warning',  label: 'PENDING' },
  approved: { dot: 'bg-success',  text: 'text-success',  label: 'APPROVED' },
  rejected: { dot: 'bg-error',    text: 'text-error',    label: 'REJECTED' },
  active:   { dot: 'bg-success',  text: 'text-success',  label: 'ACTIVE' },
};

export default function StatusBadge({ status }: { status: string }) {
  const c = config[status?.toLowerCase()] ?? config.pending;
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
