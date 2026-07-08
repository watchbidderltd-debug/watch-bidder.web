import { Handshake } from 'lucide-react';

// A dealer's record *as a voucher*: how many dealers they currently vouch for
// and how many of their vouches ever backed out. The backout count is the
// permanent, non-erasable side of the stake — revoking a vouch does not clear
// it — so a dealer who vouches carelessly wears "· K backed out" here.
export default function DealerVouchTrackRecord({
  vouched,
  backedOut,
}: {
  vouched: number;
  backedOut: number;
}) {
  // Nothing to show for a dealer who has never vouched and never been burned.
  if (vouched === 0 && backedOut === 0) return null;

  return (
    <div className="flex items-center gap-2 text-sm">
      <Handshake size={16} className="shrink-0 text-neutral-4" />
      <p>
        <span className="font-semibold text-black">
          Vouched {vouched} dealer{vouched === 1 ? '' : 's'}
        </span>
        {backedOut > 0 ? (
          <span className="text-warning"> · {backedOut} backed out</span>
        ) : (
          <span className="text-success"> · all in good standing</span>
        )}
      </p>
    </div>
  );
}
