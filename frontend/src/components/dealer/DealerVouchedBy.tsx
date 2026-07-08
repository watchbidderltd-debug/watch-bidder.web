import Link from 'next/link';
import { Fragment } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { VouchedByDealer } from '@/lib/directory';

// "Vouched by X" on a dealer's profile — the public face of an Established
// dealer staking their name. Names link to the voucher's own profile so the
// stake is checkable. Collapses a long list to "X, Y & N others" to stay one
// line. `hrefBase` matches the surrounding profile context (dealer directory vs
// seller view).
export default function DealerVouchedBy({
  vouchedBy,
  hrefBase,
}: {
  vouchedBy: VouchedByDealer[];
  hrefBase: string;
}) {
  if (vouchedBy.length === 0) return null;

  const shown = vouchedBy.slice(0, 2);
  const extra = vouchedBy.length - shown.length;

  return (
    <div className="flex items-start gap-2 text-sm text-neutral-3">
      <ShieldCheck size={16} className="shrink-0 mt-0.5 text-primary" />
      <p className="leading-snug">
        <span className="text-neutral-5">Vouched by </span>
        {shown.map((d, i) => (
          <Fragment key={d.dealerId}>
            {/* separator before every name but the first: ", " unless this is
                the last name and nothing is hidden, in which case " & " */}
            {i > 0 && (extra === 0 && i === shown.length - 1 ? ' & ' : ', ')}
            <Link
              href={`${hrefBase}/${d.dealerId}`}
              className="font-semibold text-primary hover:underline"
            >
              {d.dealerName}
            </Link>
          </Fragment>
        ))}
        {extra > 0 && (
          <span className="text-neutral-4">
            {' '}
            &amp; {extra} other{extra === 1 ? '' : 's'}
          </span>
        )}
      </p>
    </div>
  );
}
