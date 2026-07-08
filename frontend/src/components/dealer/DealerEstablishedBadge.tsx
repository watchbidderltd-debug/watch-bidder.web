import { BadgeCheck } from 'lucide-react';

// The "Established" badge: a dealer who cleared the standing bar (proven deal
// volume, clean recent conduct, few vouch strikes) and may therefore vouch for
// others. Mirrors DealerReliabilityBadge's pill shape but uses the success token
// so it reads as a distinct, earned prestige marker rather than a plain metric.
export default function DealerEstablishedBadge({
  size = 'md',
}: {
  size?: 'sm' | 'md';
}) {
  const sm = size === 'sm';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-success/10 text-success ${
        sm ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
      }`}
      title="Established dealer — cleared the standing threshold and can vouch for other dealers."
    >
      <BadgeCheck size={sm ? 13 : 15} className="shrink-0" />
      Established
    </span>
  );
}
