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
} from 'lucide-react';
import api from '@/lib/api';
import { SOCIAL_PLATFORMS, type SocialPlatformKey } from '@/lib/social';
import type {
  DealerPublicProfileData,
  DealerReviewItem,
} from '@/lib/directory';
import DealerReliabilityBadge from './DealerReliabilityBadge';

// Filled/empty star strip for a 1–5 rating. `value` may be fractional for the
// average display; stars fill on 0.5 rounding.
function Stars({ value, size = 14 }: { value: number; size?: number }) {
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

const OUTCOME_TAG: Record<
  DealerReviewItem['outcome'],
  { label: string; badge: string } | null
> = {
  completed: { label: 'Completed', badge: 'bg-success/10 text-success' },
  no_fault: { label: 'Not completed', badge: 'bg-neutral-8 text-neutral-4' },
  backed_out: { label: 'Backed out', badge: 'bg-error/10 text-error' },
};

function reviewDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
  });
}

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
}: {
  dealerId: string;
  backHref: string;
  inventoryHref?: string;
  enableReview?: boolean;
}) {
  const [profile, setProfile] = useState<DealerPublicProfileData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [unreviewedCount, setUnreviewedCount] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .get<DealerPublicProfileData>(`/dealers/${dealerId}/profile`)
      .then(({ data }) => {
        if (!active) return;
        setProfile(data);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        const status = err?.response?.status;
        setError(
          status === 403
            ? 'This dealer profile becomes available once you have a transaction with them.'
            : status === 404
              ? 'This dealer profile is not available.'
              : 'Failed to load this profile. Please refresh.',
        );
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [dealerId]);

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
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Store className="w-8 h-8 text-primary" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold text-black truncate">
                {profile.dealerName}
              </h1>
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
                      ? `Since ${reviewDate(profile.memberSince)}`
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
                {profile.reviews.map((r) => {
                  const tag = OUTCOME_TAG[r.outcome];
                  return (
                    <li key={r.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2 min-w-0">
                          <p className="text-sm font-semibold text-black truncate">
                            {r.reviewerName}
                          </p>
                          {tag && (
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${tag.badge}`}
                            >
                              {tag.label}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Stars value={r.rating} />
                          <span className="text-xs text-neutral-5">
                            {reviewDate(r.createdAt)}
                          </span>
                        </div>
                      </div>
                      {r.comment && (
                        <p className="text-sm text-neutral-3 mt-2">
                          {r.comment}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
