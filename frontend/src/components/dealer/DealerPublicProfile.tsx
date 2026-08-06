'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Store,
  MapPin,
  Package,
  Star,
  Lock,
  Handshake,
  CalendarDays,
  MessageSquare,
  ShieldCheck,
  ShieldOff,
} from 'lucide-react';
import { useSession } from '@/lib/auth-client';
import api from '@/lib/api';
import { apiErrorMessage } from '@/lib/offers';
import { SOCIAL_PLATFORMS, type SocialPlatformKey } from '@/lib/social';
import { monthYear, type DealerReviewItem } from '@/lib/directory';
import Avatar from '@/components/ui/Avatar';
import InfoHint from '@/components/InfoHint';
import ConfirmDialog from '@/components/ConfirmDialog';
import DealerReliabilityBadge from './DealerReliabilityBadge';
import DealerEstablishedBadge from './DealerEstablishedBadge';
import DealerReviewRow from './DealerReviewRow';
import DealerVouchedBy from './DealerVouchedBy';
import DealerVouchTrackRecord from './DealerVouchTrackRecord';
import useDealerProfile from './useDealerProfile';

// Public dealer "business card". Shared by the dealer directory and seller
// transaction surfaces; the backend gates access, so this only handles rendering
// the profile or the unavailable state it returns. `enableReview` is passed only
// from the dealer-context routes: it surfaces an "unreviewed deals" signpost that
// links to the deals list, where each deal is reviewed with full context.
export default function DealerPublicProfile({
  dealerId,
  backHref,
  inventoryHref,
  enableReview = false,
  reviewerHrefBase = '/dealer/directory',
}: {
  dealerId: string;
  backHref: string;
  inventoryHref?: string;
  enableReview?: boolean;
  reviewerHrefBase?: string;
}) {
  const { profile, loading, error, setProfile, reload } =
    useDealerProfile(dealerId);
  const [unreviewedCount, setUnreviewedCount] = useState(0);
  const { data: session } = useSession();
  const isOwner = !!session?.user?.id && session.user.id === dealerId;

  // Patch one review in place after a reply/contest succeeds — no refetch.
  const updateReview = (id: string, patch: Partial<DealerReviewItem>) => {
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            reviews: prev.reviews.map((r) =>
              r.id === id ? { ...r, ...patch } : r,
            ),
          }
        : prev,
    );
  };

  // Vouch / revoke, each behind a confirm dialog (`confirm` holds the pending
  // action). Both refetch the profile so the badges, track record and action
  // button reflect the new state in one round-trip.
  const [vouchBusy, setVouchBusy] = useState(false);
  const [vouchError, setVouchError] = useState('');
  const [confirm, setConfirm] = useState<'vouch' | 'revoke' | null>(null);
  const runVouchAction = async (action: 'vouch' | 'revoke') => {
    setVouchBusy(true);
    setVouchError('');
    try {
      if (action === 'vouch') {
        await api.post(`/dealers/${dealerId}/vouch`);
      } else {
        await api.delete(`/dealers/${dealerId}/vouch`);
      }
      await reload();
      setConfirm(null);
    } catch (err) {
      setVouchError(apiErrorMessage(err, 'Could not update your vouch.'));
    } finally {
      setVouchBusy(false);
    }
  };

  // Count deals with this dealer the viewer hasn't reviewed, to drive the signpost.
  useEffect(() => {
    if (!enableReview) return;
    let active = true;
    api
      .get<{ count: number }>(`/dealer/dealers/${dealerId}/reviewable-deals`)
      .then(({ data }) => active && setUnreviewedCount(data.count))
      .catch(() => active && setUnreviewedCount(0));
    return () => {
      active = false;
    };
  }, [dealerId, enableReview]);

  // Only the social keys the dealer actually filled in, in the canonical order.
  const links = profile
    ? SOCIAL_PLATFORMS.map((p) => ({
        ...p,
        url: profile.socialLinks[p.key as SocialPlatformKey],
      })).filter((p) => !!p.url)
    : [];

  return (
    <div className="space-y-6">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-4 hover:text-black transition-colors"
      >
        <ArrowLeft size={16} /> Back
      </Link>

      {loading ? (
        <div className="flex items-center justify-center py-32">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : error ? (
        <div className="text-center py-16">
          <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-7 h-7 text-neutral-5" />
          </div>
          <p className="text-base font-semibold text-black mb-1">
            Profile unavailable
          </p>
          <p className="text-sm text-neutral-4 max-w-md mx-auto">{error}</p>
        </div>
      ) : profile ? (
        <>
          {/* header */}
          <div className="bg-white border border-neutral-8 rounded-xl p-6 flex items-center gap-4">
            <Avatar
              src={profile.dealerImage}
              name={profile.dealerName}
              className="w-16 h-16 rounded-full bg-primary/10"
              fallback={<Store className="w-8 h-8 text-primary" />}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-black truncate">
                  {profile.dealerName}
                </h1>
                {profile.established && (
                  <span className="inline-flex items-center gap-1">
                    <DealerEstablishedBadge size="sm" />
                    <InfoHint label="What does Established mean?">
                      An <strong>Established</strong> dealer has a proven track
                      record: at least {profile.vouchThresholds.minCompletedDeals}{' '}
                      completed deals, a reliability score of{' '}
                      {profile.vouchThresholds.minReliabilityPercent}% or higher,
                      and no backout flag of their own in the last{' '}
                      {profile.vouchThresholds.ownFlagActiveMonths} month
                      {profile.vouchThresholds.ownFlagActiveMonths === 1
                        ? ''
                        : 's'}
                      . Only Established dealers can vouch for other dealers.
                    </InfoHint>
                  </span>
                )}
              </div>
              {profile.location && (
                <p className="text-sm text-neutral-4 flex items-center gap-1 mt-0.5">
                  <MapPin size={13} className="shrink-0" /> {profile.location}
                </p>
              )}
            </div>
          </div>

          {/* website & socials */}
          {links.length > 0 && (
            <div className="bg-white border border-neutral-8 rounded-xl p-6">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-5 mb-4">
                Website &amp; social
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {links.map((p) => {
                  const Icon = p.icon;
                  return (
                    <a
                      key={p.key}
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center gap-3 rounded-lg border border-neutral-8 px-4 py-3 hover:border-primary/40 hover:shadow-sm transition-all"
                    >
                      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-primary" />
                      </div>
                      <span className="text-sm font-semibold text-black truncate group-hover:text-primary transition-colors">
                        {p.label}
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          {/* inventory link — dealer context only */}
          {inventoryHref && (
            <Link
              href={inventoryHref}
              className="group bg-white border border-neutral-8 rounded-xl p-5 flex items-center gap-3 hover:border-primary/40 hover:shadow-sm transition-all"
            >
              <div className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Package className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-black">
                  View available inventory
                </h3>
                <p className="text-xs text-neutral-5">
                  Watches this dealer has in stock.
                </p>
              </div>
            </Link>
          )}

          {/* unreviewed-deals signpost — dealer context; reviews happen on the
              deals list where each deal's context is explicit */}
          {enableReview && unreviewedCount > 0 && (
            <Link
              href="/dealer/deals"
              className="group bg-white border border-neutral-8 rounded-xl p-5 flex items-center gap-3 hover:border-primary/40 hover:shadow-sm transition-all"
            >
              <div className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Star className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-black">
                  {unreviewedCount} deal{unreviewedCount > 1 ? 's' : ''} to review
                </h3>
                <p className="text-xs text-neutral-5">
                  You have deals with {profile.dealerName} you haven&apos;t
                  reviewed. Open them in your deals to leave a review.
                </p>
              </div>
            </Link>
          )}

          {/* reliability — public, review-derived deal-completion score */}
          <div className="bg-white border border-neutral-8 rounded-xl p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-5 mb-4">
              Reliability
            </h2>
            <DealerReliabilityBadge reliability={profile.reliability} />
            <p className="text-xs text-neutral-5 mt-3">
              How many of this dealer&apos;s reviewed deals were completed. Only
              backing out of an agreed deal lowers the score — mutual
              cancellations don&apos;t count.
            </p>
          </div>

          {/* peer vouches — who stakes their name on this dealer, this dealer's
              own record as a voucher, and (dealer context) the vouch action */}
          <div className="bg-white border border-neutral-8 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-5">
                Peer vouches
              </h2>
              <p className="text-xs text-neutral-5 mt-2">
                Established dealers can publicly vouch for another dealer,
                staking their own standing on it. If a vouched dealer backs out
                of a deal, it counts against the voucher — so a vouch is a bet on
                the voucher&apos;s judgment.
              </p>
            </div>

            {profile.vouchedBy.length > 0 ? (
              <DealerVouchedBy
                vouchedBy={profile.vouchedBy}
                hrefBase={reviewerHrefBase}
              />
            ) : (
              <p className="text-sm text-neutral-4">
                No dealers vouch for this dealer yet.
              </p>
            )}

            <DealerVouchTrackRecord
              vouched={profile.vouchTrackRecord.vouched}
              backedOut={profile.vouchTrackRecord.backedOut}
            />

            {/* vouch action — dealer context only; the backend decides who may
                vouch (Established, free slot, not self, not already vouching) */}
            {enableReview && (profile.viewerCanVouch || profile.viewerHasVouched) && (
              <div className="pt-2 border-t border-neutral-8">
                {profile.viewerHasVouched ? (
                  <button
                    onClick={() => setConfirm('revoke')}
                    disabled={vouchBusy}
                    className="inline-flex items-center gap-2 rounded-lg border border-neutral-7 px-4 py-2 text-sm font-semibold text-neutral-3 hover:border-error hover:text-error transition-colors disabled:opacity-50"
                  >
                    <ShieldOff size={16} /> Revoke vouch
                  </button>
                ) : (
                  <button
                    onClick={() => setConfirm('vouch')}
                    disabled={vouchBusy}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    <ShieldCheck size={16} /> Vouch for this dealer
                  </button>
                )}
                <p className="text-xs text-neutral-5 mt-2">
                  {profile.viewerHasVouched
                    ? 'Revoking removes your public vouch and frees a slot. Any strike already recorded still stands.'
                    : 'Publicly stake your standing on this dealer. If they later back out of a deal, it counts as a strike against you.'}
                </p>
                {/* error surfaces inside the dialog while it's open; this covers
                    the dialog-closed case */}
                {vouchError && !confirm && (
                  <p className="text-xs text-error mt-2">{vouchError}</p>
                )}
              </div>
            )}
          </div>

          <ConfirmDialog
            open={confirm !== null}
            loading={vouchBusy}
            error={vouchError}
            tone={confirm === 'revoke' ? 'danger' : 'primary'}
            icon={
              confirm === 'revoke' ? (
                <ShieldOff className="h-6 w-6 text-error" />
              ) : (
                <ShieldCheck className="h-6 w-6 text-primary" />
              )
            }
            title={
              confirm === 'revoke'
                ? 'Revoke your vouch?'
                : 'Vouch for this dealer?'
            }
            message={
              confirm === 'revoke' ? (
                <>
                  Revoking your vouch for{' '}
                  <strong className="text-black">{profile.dealerName}</strong>{' '}
                  removes the public badge and frees a slot. Any strike already
                  recorded against you still stands.
                </>
              ) : (
                <>
                  Publicly vouch for{' '}
                  <strong className="text-black">{profile.dealerName}</strong>?
                  You stake your standing: if they back out of a deal while your
                  vouch is live, you take a strike.
                </>
              )
            }
            confirmLabel={confirm === 'revoke' ? 'Revoke vouch' : 'Vouch'}
            confirmingLabel={confirm === 'revoke' ? 'Revoking…' : 'Vouching…'}
            onConfirm={() => confirm && runVouchAction(confirm)}
            onCancel={() => {
              setConfirm(null);
              setVouchError('');
            }}
          />

          {/* reputation at a glance — rating, volume, tenure */}
          <div className="bg-white border border-neutral-8 rounded-xl p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-5 mb-4">
              Track record
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-warning/10 flex items-center justify-center shrink-0">
                  <Star className="w-4 h-4 text-warning" />
                </div>
                <div>
                  {profile.starRating.average !== null ? (
                    <>
                      <p className="text-sm font-bold text-black">
                        {profile.starRating.average.toFixed(1)}
                        <span className="font-normal text-neutral-5">
                          {' '}
                          / 5
                        </span>
                      </p>
                      <p className="text-xs text-neutral-5">
                        {profile.starRating.count} review
                        {profile.starRating.count === 1 ? '' : 's'}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-bold text-black">No rating</p>
                      <p className="text-xs text-neutral-5">No reviews yet</p>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Handshake className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-bold text-black">
                    {profile.dealVolume} deal
                    {profile.dealVolume === 1 ? '' : 's'}
                  </p>
                  <p className="text-xs text-neutral-5">
                    completed on the platform
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <CalendarDays className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-bold text-black">
                    {profile.memberSince
                      ? `Since ${monthYear(profile.memberSince)}`
                      : 'New member'}
                  </p>
                  <p className="text-xs text-neutral-5">on the platform</p>
                </div>
              </div>
            </div>
          </div>

          {/* written reviews from other dealers */}
          <div className="bg-white border border-neutral-8 rounded-xl p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-5 mb-4">
              Reviews
            </h2>
            {profile.reviews.length === 0 ? (
              <div className="text-center py-8">
                <div className="w-12 h-12 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-3">
                  <MessageSquare className="w-6 h-6 text-neutral-5" />
                </div>
                <p className="text-sm font-semibold text-neutral-4">
                  No reviews yet
                </p>
                <p className="text-xs text-neutral-5 mt-1">
                  Reviews from completed deals will appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-neutral-8">
                {profile.reviews.map((r) => (
                  <DealerReviewRow
                    key={r.id}
                    review={r}
                    dealerName={profile.dealerName}
                    isOwner={isOwner}
                    reviewerHrefBase={reviewerHrefBase}
                    onUpdate={updateReview}
                  />
                ))}
              </ul>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
