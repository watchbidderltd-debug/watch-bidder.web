'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BadgeCheck,
  CalendarDays,
  Handshake,
  MapPin,
  MessageSquare,
  Package,
  Store,
  User,
  X,
} from 'lucide-react';
import api from '@/lib/api';
import { apiErrorMessage } from '@/lib/offers';
import { monthYear } from '@/lib/directory';
import { SOCIAL_PLATFORMS, type SocialPlatformKey } from '@/lib/social';
import Avatar from '@/components/ui/Avatar';
import DealerEstablishedBadge from './DealerEstablishedBadge';
import DealerReliabilityBadge from './DealerReliabilityBadge';
import DealerStars from './DealerStars';
import DealerVouchedBy from './DealerVouchedBy';
import DealerVouchTrackRecord from './DealerVouchTrackRecord';
import useDealerProfile from './useDealerProfile';

/**
 * Compact quick-view of the listing dealer — a bottom sheet on mobile, a centred
 * modal from `sm` up. Read-only: every action navigates, nothing mutates.
 *
 * Reads the same GET /dealers/:id/profile as the full DealerPublicProfile via
 * useDealerProfile, so the two cannot show different numbers.
 *
 * TWO THINGS THAT LOOK LIKE TIDY-UPS BUT ARE NOT:
 *
 * 1. `if (!open) return null` is INSIDE the component. The caller must render
 *    this unconditionally, not as {open && <DealerProfileSheet/>} — the hook
 *    caches the fetched profile in this component's state, and conditional
 *    mounting would throw it away and re-fetch on every open.
 *
 * 2. The three effects below must stay above any early return. Effect C leaves
 *    <body> position:fixed for as long as the sheet is open; if its cleanup
 *    never runs the page looks frozen. React guarantees cleanup on unmount, so
 *    the only real hazard is an edit that skips the effects.
 *
 * If a second sheet ever needs this behaviour, lift effects A–C into a shared
 * hook (components/ui/useSheet.ts) — do not copy them.
 */
export default function DealerProfileSheet({
  open,
  onClose,
  dealerId,
  dealerName,
  dealerLocation,
  isOwn = false,
}: {
  open: boolean;
  onClose: () => void;
  dealerId: string;
  /** Name already known from the listing row, so the dialog is never nameless
      and the loading state says whose profile is loading. */
  dealerName: string;
  dealerLocation?: string | null;
  /** Viewer owns this listing — hides Message (you cannot message yourself). */
  isOwn?: boolean;
}) {
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const { profile, loading, error } = useDealerProfile(dealerId, open);

  const [msgBusy, setMsgBusy] = useState(false);
  const [msgError, setMsgError] = useState('');

  // ── Effect A: focus in on open, back to the trigger on close ──────────────
  // The trigger is read from the document rather than passed in as a ref, so
  // focus returns to whichever control opened the sheet — the identity block
  // today, and the verified badge once that ticket lands.
  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement as HTMLElement | null;
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      // preventScroll on both calls: focus management must never be the thing
      // that moves the page.
      if (trigger && document.contains(trigger)) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [open]);

  // ── Effect B: Escape to close, Tab trapped inside the panel ───────────────
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      // Clicking the backdrop can drop focus onto <body> in some browsers, so
      // the last branch pulls it back in rather than letting Tab escape to the
      // page behind.
      if (!panel.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault();
        last.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // ── Effect C: lock the page, then put it back exactly where it was ────────
  // The document is the scrolling element (html/body are h-full in the root
  // layout), so position:fixed with a negative top is what stops it. Plain
  // overflow:hidden is simpler but does not stop touch-scroll on iOS Safari,
  // and mobile is this component's primary form factor. Restoring the captured
  // scrollY on cleanup is what makes "dismissing returns you to your exact
  // place" true by construction rather than by nothing having moved.
  useEffect(() => {
    if (!open) return;
    const scrollY = window.scrollY;
    const body = document.body;
    // The scrollbar disappears when the document height collapses; pad by its
    // width so desktop content does not jump sideways.
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    const previous = {
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
      paddingRight: body.style.paddingRight,
    };
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.width = '100%';
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    return () => {
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.width = previous.width;
      body.style.paddingRight = previous.paddingRight;
      window.scrollTo(0, scrollY);
    };
  }, [open]);

  if (!open) return null;

  const openConversation = async () => {
    if (msgBusy) return;
    setMsgBusy(true);
    setMsgError('');
    try {
      const { data } = await api.post<{ id: string }>(
        '/messages/conversations/ensure',
        { otherUserId: dealerId },
      );
      // Close before navigating so the scroll lock is released and focus is
      // restored while this page still exists — not during the unmount race.
      onClose();
      router.push(`/dealer/messages?conv=${data.id}`);
    } catch (e) {
      setMsgError(
        apiErrorMessage(e, 'Could not open the conversation. Please try again.'),
      );
      setMsgBusy(false);
    }
  };

  const name = profile?.dealerName ?? dealerName;
  const location = profile?.location ?? dealerLocation;
  // Only the platforms this dealer filled in, in the registry's canonical order.
  const links = profile
    ? SOCIAL_PLATFORMS.map((p) => ({
        ...p,
        url: profile.socialLinks[p.key as SocialPlatformKey],
      })).filter((p) => !!p.url)
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[85vh] flex flex-col focus:outline-none"
      >
        {/* header — rendered in every state, so the dialog always has a name */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-neutral-7 shrink-0">
          <Avatar
            src={profile?.dealerImage}
            name={name}
            className="w-10 h-10 rounded-full bg-primary/10 shrink-0"
            fallback={<Store className="w-5 h-5 text-primary" />}
          />
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="text-base font-bold text-black truncate"
            >
              {name}
            </h2>
            {location && (
              <p className="text-xs text-neutral-4 flex items-center gap-1">
                <MapPin size={11} className="shrink-0" />
                {/* truncate has to sit on the text itself: on the flex parent
                    the ellipsis never renders, it just clips mid-word. */}
                <span className="truncate">{location}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg hover:bg-neutral-8 transition-colors shrink-0"
          >
            <X size={18} className="text-neutral-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : error ? (
            <div className="bg-error/10 border border-error/20 rounded-lg p-3">
              <p className="text-sm text-error">{error}</p>
            </div>
          ) : profile ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {/* Provisional. Ticket 86caxuzyr owns the verified badge and
                    will replace this with its shared component. It is safe to
                    render unconditionally: GET /dealers/:id/profile only
                    resolves for an approved, unsuspended dealer, so a loaded
                    profile IS proof of verification. */}
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  <BadgeCheck size={13} /> Verified dealer
                </span>
                <DealerReliabilityBadge
                  reliability={profile.reliability}
                  size="sm"
                />
                {profile.established && <DealerEstablishedBadge size="sm" />}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="min-w-0">
                  {profile.starRating.average !== null ? (
                    <>
                      <DealerStars
                        value={profile.starRating.average}
                        size={12}
                      />
                      <p className="text-xs text-neutral-5 mt-1">
                        {profile.starRating.average.toFixed(1)} ·{' '}
                        {profile.starRating.count} review
                        {profile.starRating.count === 1 ? '' : 's'}
                      </p>
                    </>
                  ) : (
                    <>
                      <DealerStars value={0} size={12} />
                      <p className="text-xs text-neutral-5 mt-1">
                        No reviews yet
                      </p>
                    </>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-black flex items-center gap-1.5">
                    <Handshake className="w-3.5 h-3.5 text-primary shrink-0" />
                    {profile.dealVolume}
                  </p>
                  <p className="text-xs text-neutral-5 mt-1">
                    deal{profile.dealVolume === 1 ? '' : 's'} completed
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-black flex items-center gap-1.5">
                    <CalendarDays className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="truncate">
                      {profile.memberSince
                        ? monthYear(profile.memberSince)
                        : '—'}
                    </span>
                  </p>
                  <p className="text-xs text-neutral-5 mt-1">
                    {profile.memberSince ? 'member since' : 'new member'}
                  </p>
                </div>
              </div>

              {/* both self-null when there is nothing to show */}
              <DealerVouchedBy
                vouchedBy={profile.vouchedBy}
                hrefBase="/dealer/directory"
              />
              <DealerVouchTrackRecord
                vouched={profile.vouchTrackRecord.vouched}
                backedOut={profile.vouchTrackRecord.backedOut}
              />

              {links.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {links.map((p) => {
                    const Icon = p.icon;
                    return (
                      <a
                        key={p.key}
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={p.label}
                        title={p.label}
                        className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-colors"
                      >
                        <Icon className="w-4 h-4 text-primary" />
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Actions only once the profile loaded. If it did not, the profile
            route would fail the same way and messaging a suspended dealer is
            not something to offer — the sheet stays a banner plus close. */}
        {profile && (
          <div className="px-5 py-4 border-t border-neutral-7 shrink-0 space-y-2">
            {msgError && (
              <div className="bg-error/10 border border-error/20 rounded-lg p-3">
                <p className="text-sm text-error">{msgError}</p>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/dealer/directory/${dealerId}`}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
              >
                <User size={15} /> Full profile
              </Link>
              <Link
                href={`/dealer/inventory/browse?dealer=${dealerId}`}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-neutral-7 text-neutral-3 text-sm font-semibold hover:bg-neutral-8 transition-colors"
              >
                <Package size={15} /> Their stock
              </Link>
              {!isOwn && (
                <button
                  type="button"
                  onClick={openConversation}
                  disabled={msgBusy}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-neutral-7 text-neutral-3 text-sm font-semibold hover:bg-neutral-8 transition-colors disabled:opacity-50"
                >
                  <MessageSquare size={15} />{' '}
                  {msgBusy ? 'Opening…' : 'Message'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
