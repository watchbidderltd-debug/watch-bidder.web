'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  ShieldOff,
  AlertTriangle,
  Handshake,
  Info,
  BadgeCheck,
} from 'lucide-react';
import api from '@/lib/api';
import { apiErrorMessage } from '@/lib/offers';
import ConfirmDialog from '@/components/ConfirmDialog';
import type { GivenVouchesData, GivenVouch } from '@/lib/directory';

function vouchDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// A dealer's management view of every vouch they have given: current slot usage,
// each vouchee's status, whether any turned into a strike, and a revoke action
// for live vouches. Backend enforces all the rules; this only renders and calls.
export default function DealerVouchesPage() {
  const [data, setData] = useState<GivenVouchesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revokingId, setRevokingId] = useState<string | null>(null);
  // The live vouch pending a revoke confirmation, if any.
  const [pendingRevoke, setPendingRevoke] = useState<GivenVouch | null>(null);

  const load = () =>
    api
      .get<GivenVouchesData>('/dealer/vouches')
      .then(({ data }) => {
        setData(data);
        setError('');
      })
      .catch(() => setError('Failed to load your vouches. Please refresh.'))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const revoke = async (v: GivenVouch) => {
    setRevokingId(v.id);
    setError('');
    try {
      await api.delete(`/dealers/${v.voucheeId}/vouch`);
      await load();
      setPendingRevoke(null);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not revoke this vouch.'));
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-black">My vouches</h1>
        <p className="text-sm text-neutral-4 mt-1 max-w-2xl">
          Dealers you publicly vouch for. Vouching stakes your standing: if a
          dealer you vouch for backs out of a deal, it counts as a strike against
          you. Revoking stops any further exposure, but a strike already recorded
          still stands.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-32">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : error && !data ? (
        <div className="text-center py-16">
          <p className="text-sm text-neutral-4">{error}</p>
        </div>
      ) : data ? (
        <>
          {/* standing summary — can this dealer still vouch, and the two stakes
              (slots used, active strikes) at a glance */}
          <div className="bg-white border border-neutral-8 rounded-xl p-5 space-y-4">
            {data.established ? (
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-success/10 flex items-center justify-center shrink-0">
                  <BadgeCheck className="w-5 h-5 text-success" />
                </div>
                <div>
                  <p className="text-sm font-bold text-black">
                    You&apos;re Established
                  </p>
                  <p className="text-xs text-neutral-5">
                    You can vouch for other dealers.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-warning/10 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-warning" />
                </div>
                <div>
                  <p className="text-sm font-bold text-black">Vouching paused</p>
                  <p className="text-xs text-neutral-5">
                    {data.activeStrikes >= data.thresholds.maxActiveStrikes
                      ? `${data.activeStrikes} active strike${
                          data.activeStrikes === 1 ? '' : 's'
                        } have paused your Established standing. It returns automatically as strikes expire.`
                      : 'Your standing is below the bar to vouch right now — see your public profile for details.'}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="flex items-center gap-3 rounded-lg border border-neutral-8 px-4 py-3">
                <Handshake className="w-4 h-4 text-primary shrink-0" />
                <div>
                  <p className="text-sm font-bold text-black">
                    {data.slotsUsed} of {data.slotsMax}
                  </p>
                  <p className="text-xs text-neutral-5">vouch slots used</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-neutral-8 px-4 py-3">
                <AlertTriangle
                  className={`w-4 h-4 shrink-0 ${
                    data.activeStrikes > 0 ? 'text-warning' : 'text-neutral-5'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold text-black">
                    {data.activeStrikes} of {data.thresholds.maxActiveStrikes}
                  </p>
                  <p className="text-xs text-neutral-5">
                    active strikes ·{' '}
                    {data.thresholds.maxActiveStrikes - data.activeStrikes > 0
                      ? `${
                          data.thresholds.maxActiveStrikes - data.activeStrikes
                        } before the badge pauses`
                      : 'badge paused'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* how it works — numbers come from the backend (admin-tunable) */}
          <div className="bg-neutral-9 border border-neutral-8 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Info className="w-4 h-4 text-neutral-4 shrink-0" />
              <h2 className="text-sm font-bold text-black">
                How vouching works
              </h2>
            </div>
            <ul className="space-y-2.5 text-xs text-neutral-3 leading-relaxed">
              <li>
                <span className="font-semibold text-black">
                  Established dealers can vouch.
                </span>{' '}
                You become Established — and earn the badge on your profile —
                once you have {data.thresholds.minCompletedDeals}+ completed
                deals, a reliability score of at least{' '}
                {data.thresholds.minReliabilityPercent}%, and no backout flag of
                your own in the last {data.thresholds.ownFlagActiveMonths} month
                {data.thresholds.ownFlagActiveMonths === 1 ? '' : 's'}.
              </li>
              <li>
                <span className="font-semibold text-black">
                  Vouching is a two-sided stake.
                </span>{' '}
                Putting your name behind another dealer strengthens your track
                record while they perform well — and costs you if they don&apos;t.
              </li>
              <li>
                <span className="font-semibold text-black">Strikes.</span> If a
                dealer you vouch for backs out of a deal while your vouch is live,
                you take a strike. {data.thresholds.maxActiveStrikes} active
                strikes removes your Established badge and your ability to vouch.
              </li>
              <li>
                <span className="font-semibold text-black">
                  Standing recovers over time.
                </span>{' '}
                A strike stays active for {data.thresholds.strikeActiveMonths}{' '}
                month
                {data.thresholds.strikeActiveMonths === 1 ? '' : 's'}, then
                expires — so a run of bad luck doesn&apos;t cost you the badge
                forever.
              </li>
              <li>
                <span className="font-semibold text-black">
                  Slots &amp; revoking.
                </span>{' '}
                You can hold up to {data.thresholds.maxLiveVouches} live vouches
                at once. Revoke anytime to free a slot and stop future exposure —
                but a strike already recorded still stands.
              </li>
            </ul>
          </div>

          {error && <p className="text-sm text-error">{error}</p>}

          {data.vouches.length === 0 ? (
            <div className="bg-white border border-neutral-8 rounded-xl p-10 text-center">
              <div className="w-12 h-12 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-3">
                <ShieldCheck className="w-6 h-6 text-neutral-5" />
              </div>
              <p className="text-sm font-semibold text-neutral-4">
                You haven&apos;t vouched for anyone yet
              </p>
              <p className="text-xs text-neutral-5 mt-1 max-w-sm mx-auto">
                Open a dealer&apos;s profile from the directory and use
                &ldquo;Vouch for this dealer&rdquo; to stake your standing on
                them.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {data.vouches.map((v) => (
                <li
                  key={v.id}
                  className="bg-white border border-neutral-8 rounded-xl p-5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/dealer/directory/${v.voucheeId}`}
                      className="text-sm font-bold text-black hover:text-primary transition-colors truncate block"
                    >
                      {v.voucheeName}
                    </Link>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      {v.status === 'live' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-success/10 text-success px-2 py-0.5 text-[11px] font-semibold">
                          <ShieldCheck size={12} /> Live
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-neutral-8 text-neutral-4 px-2 py-0.5 text-[11px] font-semibold">
                          <ShieldOff size={12} /> Revoked
                        </span>
                      )}
                      {v.backedOut && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 text-warning px-2 py-0.5 text-[11px] font-semibold">
                          <AlertTriangle size={12} /> Backed out
                        </span>
                      )}
                      <span className="text-[11px] text-neutral-5">
                        Vouched {vouchDate(v.createdAt)}
                      </span>
                    </div>
                  </div>

                  {v.status === 'live' && (
                    <button
                      onClick={() => setPendingRevoke(v)}
                      disabled={revokingId === v.id}
                      className="shrink-0 inline-flex items-center gap-2 rounded-lg border border-neutral-7 px-3 py-2 text-sm font-semibold text-neutral-3 hover:border-error hover:text-error transition-colors disabled:opacity-50"
                    >
                      <ShieldOff size={15} /> Revoke
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}

      <ConfirmDialog
        open={pendingRevoke !== null}
        loading={revokingId !== null}
        error={error}
        tone="danger"
        icon={<ShieldOff className="h-6 w-6 text-error" />}
        title="Revoke this vouch?"
        message={
          <>
            Revoking your vouch for{' '}
            <strong className="text-black">{pendingRevoke?.voucheeName}</strong>{' '}
            removes the public badge and frees a slot. Any strike already
            recorded against you still stands.
          </>
        }
        confirmLabel="Revoke vouch"
        confirmingLabel="Revoking…"
        onConfirm={() => pendingRevoke && revoke(pendingRevoke)}
        onCancel={() => setPendingRevoke(null)}
      />
    </div>
  );
}
