import { Star } from 'lucide-react';

// Filled/empty star strip for a 1–5 rating. `value` may be fractional for the
// average display; stars fill on 0.5 rounding.
export default function DealerStars({
  value,
  size = 14,
}: {
  value: number;
  size?: number;
}) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          className={
            Math.round(value) >= i
              ? 'text-warning fill-warning'
              : 'text-neutral-7'
          }
        />
      ))}
    </span>
  );
}
