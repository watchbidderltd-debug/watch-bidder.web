import { ShieldCheck, ShieldQuestion } from 'lucide-react';
import type { DealerReliability } from '@/lib/directory';

// Public reliability badge: "94% deals completed", or a friendly placeholder for
// dealers with too few counting deals to show a meaningful number. Reused on the
// dealer profile and the global-search dealer rows so the signal reads the same
// everywhere a dealer is represented.
export default function DealerReliabilityBadge({
  reliability,
  size = 'md',
}: {
  reliability: DealerReliability;
  size?: 'sm' | 'md';
}) {
  const sm = size === 'sm';
  const icon = sm ? 13 : 15;
  const base = `inline-flex items-center gap-1.5 rounded-full font-semibold ${
    sm ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
  }`;

  if (reliability.percent === null) {
    return (
      <span
        className={`${base} bg-neutral-8 text-neutral-4`}
        title="Not enough completed deals yet to show a reliability score."
      >
        <ShieldQuestion size={icon} className="shrink-0" />
        {sm ? 'New dealer' : 'New — not enough completed deals yet'}
      </span>
    );
  }

  return (
    <span
      className={`${base} bg-primary/10 text-primary`}
      title={`${reliability.completed} of ${
        reliability.completed + reliability.backouts
      } reviewed deals completed.`}
    >
      <ShieldCheck size={icon} className="shrink-0" />
      {reliability.percent}% deals completed
    </span>
  );
}
