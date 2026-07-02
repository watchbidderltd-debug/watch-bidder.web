"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  Package,
  Minus,
  Plus,
  Loader2,
  CheckCircle2,
  CheckCircle,
  Tag,
  Gavel,
  Check,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';
import api from '@/lib/api';

// ── Types ──────────────────────────────────────────────────────────────────

interface AuctionDetail {
  id: string;
  brand: string;
  model: string;
  reference: string;
  serial: string;
  year: string;
  condition: string;
  hasBox: boolean;
  hasPapers: boolean;
  description: string;
  endsAt: string;
  createdAt: string;
  photos: string[];
  fulfilmentShip: boolean;
  fulfilmentMeetup: boolean;
  status: string;
  myBidAmount: number | null;
  isOwnListing?: boolean;
  audience?: string;
  expectedPrice?: number | null;
}

interface BidRow {
  id: string;
  amount: number;
  status: string;
  createdAt: string;
  transactionId: string | null;
  distanceMiles: number | null;
}

interface DealerBidView {
  label: string;
  amount: number;
  createdAt: string;
  status: string;
  isOwn: boolean;
  isHighest: boolean;
}

interface OpenBidsResponse {
  bids: DealerBidView[];
  minIncrement: number;
}

// ── Helpers ─────────────────────────────────────────────────────────────────

const DEALER_FEE_RATE = parseFloat(process.env.NEXT_PUBLIC_DEALER_FEE_RATE ?? '0.02');

const fmt = (n: number) =>
  new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 0,
  }).format(n);

const fmtPlain = (n: number) =>
  new Intl.NumberFormat('en-GB', { minimumFractionDigits: 0 }).format(n);

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function getTimeComponents(endsAt: string, now: number) {
  const diff = new Date(endsAt).getTime() - now;
  if (diff <= 0) return { hrs: '00', min: '00', sec: '00', ended: true };
  return {
    hrs: String(Math.floor(diff / 3600000)).padStart(2, '0'),
    min: String(Math.floor((diff / 60000) % 60)).padStart(2, '0'),
    sec: String(Math.floor((diff / 1000) % 60)).padStart(2, '0'),
    ended: false,
  };
}

// ── Bid modal ────────────────────────────────────────────────────────────────

function BidModal({
  open,
  onClose,
  current,
  highestBid,
  minIncrement,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  current: number;
  highestBid?: number;
  minIncrement?: number;
  onSubmit: (amount: number) => Promise<void>;
}) {
  const isOpen = highestBid != null && minIncrement != null;
  const minRequired = isOpen ? highestBid + minIncrement : 0;
  const stepSize = isOpen ? minIncrement : 500;

  const defaultAmount = isOpen
    ? Math.max(current || 0, minRequired)
    : current;

  const [amount, setAmount] = useState(defaultAmount);
  const [display, setDisplay] = useState(fmtPlain(defaultAmount));
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      const def = isOpen ? Math.max(current || 0, minRequired) : current;
      setAmount(def);
      setDisplay(fmtPlain(def));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const step = (delta: number) => {
    const next = Math.max(0, amount + delta);
    setAmount(next);
    setDisplay(fmtPlain(next));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, '');
    const num = parseInt(raw, 10) || 0;
    setAmount(num);
    setDisplay(raw === '' ? '' : fmtPlain(num));
  };

  const invalid = isOpen ? amount < minRequired : amount <= 0;

  const handleSubmit = async () => {
    if (invalid || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit(amount);
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div
        className="relative z-10 bg-white rounded-2xl p-6 mx-4 max-w-sm w-full shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-bold text-black mb-1">Your Bid</h3>

        {/* Open bidding context */}
        {isOpen && highestBid > 0 && (
          <div className="flex items-center justify-between bg-neutral-9 rounded-lg px-3 py-2 mb-4 text-sm">
            <span className="text-neutral-4">Current leader</span>
            <span className="font-bold text-black">{fmt(highestBid)}</span>
          </div>
        )}
        {isOpen && (
          <p className="text-xs text-neutral-5 mb-4">
            Minimum bid: <span className="font-semibold text-black">{fmt(minRequired)}</span>
            {' '}(+{fmt(minIncrement)} increment)
          </p>
        )}
        {!isOpen && (
          <p className="text-sm text-neutral-4 mb-6">Set your offer in whole GBP.</p>
        )}

        {/* stepper */}
        <div className="flex items-center mb-4">
          <button
            onClick={() => step(-stepSize)}
            className="w-12 h-12 bg-primary text-white flex items-center justify-center rounded-l-lg hover:bg-primary/90 transition-colors shrink-0"
          >
            <Minus size={20} />
          </button>
          <div
            className="h-12 flex-1 border-t border-b border-neutral-7 flex items-center justify-center cursor-text"
            onClick={() => inputRef.current?.focus()}
          >
            <span className="text-xl font-bold text-black">£</span>
            <input
              ref={inputRef}
              type="text"
              inputMode="numeric"
              value={display}
              onChange={handleChange}
              onFocus={(e) => e.target.select()}
              onBlur={() => setDisplay(fmtPlain(amount))}
              style={{ width: `${Math.max(2, display.length)}ch` }}
              className="text-xl font-bold text-black bg-transparent outline-none"
            />
          </div>
          <button
            onClick={() => step(stepSize)}
            className="w-12 h-12 bg-primary text-white flex items-center justify-center rounded-r-lg hover:bg-primary/90 transition-colors shrink-0"
          >
            <Plus size={20} />
          </button>
        </div>

        {amount > 0 && !isOpen && (
          <div className="bg-neutral-9 rounded-lg px-4 py-3 mb-4 space-y-1.5">
            <div className="flex justify-between text-sm">
              <span className="text-neutral-4">Your bid (total cost to you)</span>
              <span className="font-semibold text-black">£{amount.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral-4">Platform fee (2%)</span>
              <span className="text-neutral-3">−£{Math.round(amount * DEALER_FEE_RATE).toLocaleString()}</span>
            </div>
            <div className="h-px bg-neutral-7" />
            <div className="flex justify-between text-sm">
              <span className="text-neutral-4">Amount sent to seller</span>
              <span className="font-semibold text-black">£{(amount - Math.round(amount * DEALER_FEE_RATE)).toLocaleString()}</span>
            </div>
          </div>
        )}

        {invalid && (
          <p className="text-xs text-error mb-4">
            {isOpen
              ? `Bid must be at least ${fmt(minRequired)}`
              : 'Bid must be greater than £0'}
          </p>
        )}

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 text-sm font-semibold text-neutral-3 bg-neutral-8 hover:bg-neutral-7 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={invalid || submitting}
            className="flex-1 py-2.5 text-sm font-semibold text-white bg-primary hover:bg-primary/90 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin mx-auto" />
            ) : (
              'Set Bid'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Success overlay ──────────────────────────────────────────────────────────

function BidSuccess({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div
        className="relative z-10 bg-white rounded-2xl p-8 mx-4 max-w-sm w-full text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-16 h-16 bg-success/10 rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-8 h-8 text-success" />
        </div>
        <h3 className="text-xl font-bold text-black mb-2">Bid Placed!</h3>
        <p className="text-sm text-neutral-4 leading-relaxed mb-6">
          You&apos;ll be notified when the auction ends and if your bid wins.
        </p>
        <button
          onClick={onClose}
          className="w-full py-2.5 text-sm font-semibold text-white bg-primary hover:bg-primary/90 rounded-lg transition-colors"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function DealerAuctionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const now = useNow();

  const [auction, setAuction] = useState<AuctionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  // Seller-side bids (own listings)
  const [bids, setBids] = useState<BidRow[]>([]);

  // Accept bid flow
  const [acceptingBid, setAcceptingBid] = useState<BidRow | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [acceptSuccess, setAcceptSuccess] = useState(false);

  // Open bids (dealer-to-dealer, non-own)
  const [openBids, setOpenBids] = useState<DealerBidView[]>([]);
  const [minIncrement, setMinIncrement] = useState(100);

  const [activePhoto, setActivePhoto] = useState(0);
  const [bidModalOpen, setBidModalOpen] = useState(false);
  const [bidSuccess, setBidSuccess] = useState(false);
  const [bidError, setBidError] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);

  const isOpenBidAuction =
    auction?.audience === 'dealers' && !auction?.isOwnListing;

  const fetchOpenBids = useCallback(() => {
    api
      .get<OpenBidsResponse>(`/dealer/listings/${id}/bids`)
      .then(({ data }) => {
        setOpenBids(data.bids);
        setMinIncrement(data.minIncrement);
      })
      .catch(() => {});
  }, [id]);

  useEffect(() => {
    api
      .get<AuctionDetail>(`/dealer/auctions/${id}`)
      .then(({ data }) => {
        setAuction(data);
        // Track the view for the dashboard "Recently viewed" row. Others'
        // listings only, fire-and-forget — never let it affect the page.
        if (!data.isOwnListing) {
          api
            .post('/dealer/recent-views', { itemType: 'auction', itemId: id })
            .catch(() => {});
        }
        if (data.isOwnListing) {
          api
            .get<BidRow[]>(`/auctions/${id}/bids`)
            .then(({ data: b }) => setBids(b))
            .catch(() => {});
        }
        if (data.audience === 'dealers' && !data.isOwnListing) {
          api
            .get<OpenBidsResponse>(`/dealer/listings/${id}/bids`)
            .then(({ data: d }) => {
              setOpenBids(d.bids);
              setMinIncrement(d.minIncrement);
            })
            .catch(() => {});
        }
      })
      .catch(() => setFetchError('Auction not found or unavailable.'))
      .finally(() => setLoading(false));
  }, [id]);

  // Poll bids every 5 s on active dealer-to-dealer auctions
  useEffect(() => {
    if (!isOpenBidAuction) return;
    const t = setInterval(fetchOpenBids, 5000);
    return () => clearInterval(t);
  }, [isOpenBidAuction, fetchOpenBids]);

  const handleAcceptBid = async () => {
    if (!acceptingBid || accepting) return;
    setAccepting(true);
    setAcceptError(null);
    try {
      const res = await api.post<{ transactionId: string }>(
        `/auctions/${id}/bids/${acceptingBid.id}/accept`,
      );
      setAcceptingBid(null);
      setAcceptSuccess(true);
      setTimeout(() => router.push(`/dealer/transactions/${res.data.transactionId}`), 1800);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? 'Failed to accept bid. Please try again.';
      setAcceptError(msg);
    } finally {
      setAccepting(false);
    }
  };

  const handleRemoveBid = async () => {
    if (removing) return;
    setRemoving(true);
    try {
      await api.delete(`/dealer/auctions/${id}/bid`);
      setAuction((prev) => prev ? { ...prev, myBidAmount: null } : prev);
      setConfirmRemove(false);
    } catch {
      setBidError('Failed to remove bid. Please try again.');
      setConfirmRemove(false);
    } finally {
      setRemoving(false);
    }
  };

  const handlePlaceBid = async (amount: number) => {
    setBidError('');
    try {
      await api.post(`/dealer/auctions/${id}/bid`, { amount });
      setAuction((prev) => prev ? { ...prev, myBidAmount: amount } : prev);
      setBidModalOpen(false);
      setBidSuccess(true);
      if (isOpenBidAuction) fetchOpenBids();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? 'Failed to place bid. Please try again.';
      setBidError(msg);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (fetchError || !auction) {
    return (
      <div className="space-y-4">
        <Link
          href="/dealer/auctions"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-4 hover:text-black transition-colors"
        >
          <ArrowLeft size={16} /> Back
        </Link>
        <div className="rounded-xl border border-error/20 bg-error/5 px-6 py-5 text-sm text-error">
          {fetchError || 'Auction not found.'}
        </div>
      </div>
    );
  }

  const time = getTimeComponents(auction.endsAt, now);
  const isFrozen = auction.status === 'frozen';
  const isEnded = !isFrozen && (time.ended || auction.status !== 'active');
  const canBid = !isEnded && !isFrozen;
  const isOwnListing = auction.isOwnListing === true;

  return (
    <>
      {/* Accept bid confirmation modal */}
      {acceptingBid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-semibold text-black mb-2">Accept this bid?</h2>
            <p className="text-sm text-neutral-4 mb-4">
              Accepting{' '}
              <span className="font-semibold text-black">{fmt(acceptingBid.amount)}</span>
              {' '}will close the auction and start the transaction.
            </p>
            {acceptError && (
              <div className="flex items-start gap-2 bg-error/5 border border-error/20 rounded-lg px-4 py-3 mb-4">
                <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
                <p className="text-sm text-error">{acceptError}</p>
              </div>
            )}
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => { setAcceptingBid(null); setAcceptError(null); }}
                disabled={accepting}
                className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleAcceptBid}
                disabled={accepting}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-success rounded-lg hover:bg-success/90 transition-colors disabled:opacity-50"
              >
                {accepting && <Loader2 className="w-4 h-4 animate-spin" />}
                {accepting ? 'Accepting…' : 'Accept Bid'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Accept success overlay */}
      {acceptSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-8 w-full max-w-sm text-center shadow-xl">
            <div className="w-16 h-16 bg-success/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-success" />
            </div>
            <h2 className="text-xl font-bold text-black mb-2">Bid Accepted!</h2>
            <p className="text-sm text-neutral-4">Redirecting to transaction…</p>
          </div>
        </div>
      )}

      <div className={`space-y-6 ${!isEnded ? 'pb-20 lg:pb-0' : ''}`}>

        {/* ── Back + title ── */}
        <div>
          <Link
            href="/dealer/auctions"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-4 hover:text-black transition-colors mb-3"
          >
            <ArrowLeft size={16} /> Back to Auctions
          </Link>
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-2xl font-bold text-black">
              {auction.brand} {auction.model}
            </h1>
            <span
              className={`shrink-0 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest px-3 py-1.5 rounded-full ${
                isFrozen
                  ? 'bg-warning/10 text-warning'
                  : isEnded
                  ? 'bg-neutral-8 text-neutral-4'
                  : 'bg-success/10 text-success'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${isFrozen ? 'bg-warning' : isEnded ? 'bg-neutral-5' : 'bg-success'}`}
              />
              {isFrozen ? 'Paused' : isEnded ? 'Ended' : 'Live'}
            </span>
          </div>
        </div>

        {/* Frozen banner */}
        {auction.status === 'frozen' && (
          <div className="flex items-start gap-4 bg-warning/5 border border-warning/30 rounded-xl p-4 md:p-5">
            <div className="w-10 h-10 rounded-full bg-warning/10 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-warning" />
            </div>
            <div>
              <p className="text-sm font-semibold text-warning">Auction paused</p>
              <p className="text-xs text-neutral-4 mt-0.5">
                This auction is temporarily paused while the seller is under review. No bids can be placed or accepted until the review is resolved.
              </p>
            </div>
          </div>
        )}

        {/* ── Main grid ── */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">

          {/* LEFT — photos + details */}
          <div className="space-y-5">

            {/* Photo gallery */}
            <div className="bg-white border border-neutral-8 rounded-xl overflow-hidden">
              <div className="aspect-[16/9] bg-neutral-8 flex items-center justify-center">
                {auction.photos[activePhoto] ? (
                  <Image
                    src={auction.photos[activePhoto]}
                    alt={`${auction.brand} ${auction.model}`}
                    width={800}
                    height={450}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Package className="w-16 h-16 text-neutral-5" />
                )}
              </div>
              {auction.photos.length > 1 && (
                <div className="grid grid-cols-4 gap-2 p-3 border-t border-neutral-8">
                  {auction.photos.map((url, i) => (
                    <button
                      key={i}
                      onClick={() => setActivePhoto(i)}
                      className={`aspect-[3/2] rounded-lg overflow-hidden border-2 transition-all ${
                        i === activePhoto
                          ? 'border-primary'
                          : 'border-transparent hover:border-neutral-6'
                      }`}
                    >
                      <Image
                        src={url}
                        alt={`Photo ${i + 1}`}
                        width={160}
                        height={107}
                        className="w-full h-full object-contain"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Watch details */}
            <div className="bg-white border border-neutral-8 rounded-xl p-5">
              <h2 className="text-base font-semibold text-black mb-3">
                Watch Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
                {[
                  { label: 'Brand', value: auction.brand },
                  { label: 'Model', value: auction.model },
                  { label: 'Reference', value: auction.reference || '—' },
                  { label: 'Serial', value: auction.serial || '—' },
                  { label: 'Year', value: auction.year || '—' },
                  { label: 'Condition', value: auction.condition },
                ].map(({ label, value }) => (
                  <div
                    key={label}
                    className="flex items-center justify-between py-2.5 border-b border-neutral-8"
                  >
                    <span className="text-[11px] text-neutral-4 uppercase tracking-wide font-medium">
                      {label}
                    </span>
                    <span className="text-sm font-medium text-black capitalize">
                      {value}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between py-2.5 border-b border-neutral-8">
                  <span className="text-[11px] text-neutral-4 uppercase tracking-wide font-medium">
                    Included
                  </span>
                  <div className="flex gap-1.5">
                    {auction.hasBox && (
                      <span className="px-2 py-0.5 text-xs font-medium bg-neutral-9 border border-neutral-7 rounded-full text-neutral-2">
                        Box
                      </span>
                    )}
                    {auction.hasPapers && (
                      <span className="px-2 py-0.5 text-xs font-medium bg-neutral-9 border border-neutral-7 rounded-full text-neutral-2">
                        Papers
                      </span>
                    )}
                    {!auction.hasBox && !auction.hasPapers && (
                      <span className="text-sm font-medium text-black">Watch only</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between py-2.5 border-b border-neutral-8">
                  <span className="text-[11px] text-neutral-4 uppercase tracking-wide font-medium">
                    Fulfilment
                  </span>
                  <div className="flex gap-1.5">
                    {auction.fulfilmentShip && (
                      <span className="px-2 py-0.5 text-xs font-medium bg-neutral-9 border border-neutral-7 rounded-full text-neutral-2">
                        Shipping
                      </span>
                    )}
                    {auction.fulfilmentMeetup && (
                      <span className="px-2 py-0.5 text-xs font-medium bg-neutral-9 border border-neutral-7 rounded-full text-neutral-2">
                        Meetup
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Open bids — dealer-to-dealer, visible to all bidding dealers */}
            {isOpenBidAuction && (
              <div className="bg-white border border-neutral-8 rounded-xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Gavel className="w-4 h-4 text-neutral-4" />
                    <h2 className="text-base font-semibold text-black">
                      Live Bids
                      {openBids.length > 0 && (
                        <span className="ml-2 text-sm font-normal text-neutral-4">
                          ({openBids.length})
                        </span>
                      )}
                    </h2>
                  </div>
                  <span className="text-xs text-neutral-5">Updates every 5s</span>
                </div>

                {openBids.length === 0 ? (
                  <p className="text-sm text-neutral-4">No bids yet — be the first.</p>
                ) : (
                  <div className="flex flex-col divide-y divide-neutral-8">
                    {openBids.map((bid) => (
                      <div
                        key={`${bid.label}-${bid.amount}`}
                        className={`flex items-center justify-between py-3 gap-3 ${
                          bid.isOwn ? 'bg-primary/5 -mx-5 px-5 rounded-lg' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {bid.isHighest ? (
                            <span className="w-6 h-6 rounded-full bg-success/10 flex items-center justify-center shrink-0">
                              <Check className="w-3.5 h-3.5 text-success" />
                            </span>
                          ) : (
                            <span className="w-6 h-6 rounded-full bg-neutral-8 flex items-center justify-center text-xs font-bold text-neutral-4 shrink-0">
                              —
                            </span>
                          )}
                          <div>
                            <p className="text-sm font-semibold text-black">
                              {bid.isOwn ? 'Your bid' : bid.label}
                            </p>
                            <p className="text-xs text-neutral-5">
                              {new Date(bid.createdAt).toLocaleTimeString('en-GB', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-base font-bold ${bid.isOwn ? 'text-primary' : 'text-black'}`}>
                            {fmt(bid.amount)}
                          </span>
                          {bid.isHighest && (
                            <span className="text-[11px] font-semibold text-success bg-success/10 px-2 py-0.5 rounded-full">
                              Leader
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {openBids.length > 0 && (
                  <p className="text-xs text-neutral-5 mt-3">
                    Min increment: {fmt(minIncrement)}
                  </p>
                )}
              </div>
            )}

            {/* Bids — visible to posting dealer only */}
            {isOwnListing && (
              <div className="bg-white border border-neutral-8 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Gavel className="w-4 h-4 text-neutral-4" />
                  <h2 className="text-base font-semibold text-black">
                    Bids
                    {bids.length > 0 && (
                      <span className="ml-2 text-sm font-normal text-neutral-4">
                        ({bids.length})
                      </span>
                    )}
                  </h2>
                </div>

                {bids.length === 0 ? (
                  <p className="text-sm text-neutral-4">No bids yet.</p>
                ) : (
                  <div className="flex flex-col divide-y divide-neutral-8">
                    {bids.map((bid, i) => (
                      <div key={bid.id} className="flex items-center justify-between py-3 gap-4">
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-full bg-neutral-8 flex items-center justify-center text-xs font-bold text-neutral-4 shrink-0">
                            {i + 1}
                          </span>
                          <div>
                            <p className="text-sm font-bold text-black">{fmt(bid.amount)}</p>
                            {bid.distanceMiles != null && (
                              <p className="text-xs text-neutral-5">{bid.distanceMiles} mi away</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {bid.transactionId ? (
                            <Link
                              href={`/dealer/transactions/${bid.transactionId}`}
                              className="text-xs font-semibold text-success border border-success/30 px-3 py-1.5 rounded-lg hover:bg-success/5 transition-colors"
                            >
                              View Transaction →
                            </Link>
                          ) : bid.status === 'declined' ? (
                            <span className="text-xs font-semibold text-neutral-4 bg-neutral-8 px-2 py-0.5 rounded-full">
                              Declined
                            </span>
                          ) : bid.status === 'frozen' ? (
                            <span className="text-xs font-semibold text-warning bg-warning/10 px-2 py-1 rounded-full">
                              Paused — under review
                            </span>
                          ) : canBid ? (
                            <button
                              onClick={() => { setAcceptError(null); setAcceptingBid(bid); }}
                              className="flex items-center gap-1.5 text-sm font-semibold text-success border border-success rounded-lg px-3 py-1.5 hover:bg-success/5 transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Accept
                            </button>
                          ) : (
                            <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                              Active
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Seller notes */}
            {auction.description && (
              <div className="bg-white border border-neutral-8 rounded-xl p-5">
                <h2 className="text-base font-semibold text-black mb-3">
                  Seller Notes
                </h2>
                <p className="text-sm text-neutral-3 leading-relaxed">
                  {auction.description}
                </p>
              </div>
            )}
          </div>

          {/* RIGHT — auction info sidebar */}
          <div className="lg:self-start lg:sticky lg:top-6">
            <div className="bg-white border border-neutral-8 rounded-xl p-5 space-y-0">

              {/* Countdown */}
              <div className="mb-4">
                <span className="text-[11px] text-neutral-4 uppercase tracking-wide font-medium block mb-2">
                  Time Left
                </span>
                {isEnded ? (
                  <div className="rounded-lg bg-neutral-8 py-3 text-center text-sm font-semibold text-neutral-4">
                    Auction Ended
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { val: time.hrs, label: 'Hrs' },
                      { val: time.min, label: 'Min' },
                      { val: time.sec, label: 'Sec' },
                    ].map((t) => (
                      <div
                        key={t.label}
                        className="bg-neutral-9 border border-neutral-8 rounded-lg py-2 text-center"
                      >
                        <span className="block text-lg font-bold text-black tabular-nums">
                          {t.val}
                        </span>
                        <span className="text-[10px] text-neutral-4 uppercase">
                          {t.label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Seller's guide price — non-binding, hidden when unset */}
              {auction.expectedPrice != null && auction.expectedPrice > 0 && (
                <div className="py-3 border-t border-neutral-8">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[11px] text-neutral-4 uppercase tracking-wide font-medium">
                      Seller&apos;s Guide Price
                    </span>
                    <span className="text-lg font-bold text-black">
                      {fmt(auction.expectedPrice)}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-5">
                    Guide only — you can bid above or below.
                  </p>
                </div>
              )}

              {/* Current leader (open bidding) */}
              {isOpenBidAuction && openBids.length > 0 && (() => {
                const leader = openBids.find((b) => b.isHighest);
                const isLeading = leader?.isOwn === true;
                return (
                  <div className="py-3 border-t border-neutral-8">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] text-neutral-4 uppercase tracking-wide font-medium">
                        Current Leader
                      </span>
                      <span className="text-lg font-bold text-black">
                        {leader ? fmt(leader.amount) : '—'}
                      </span>
                    </div>
                    {isLeading && (
                      <p className="text-xs font-semibold text-success flex items-center gap-1">
                        <Check className="w-3 h-3" /> You&apos;re leading
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* Your bid */}
              {auction.myBidAmount != null && (
                <div className="py-3 border-t border-neutral-8">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-neutral-4 uppercase tracking-wide font-medium">
                      Your Bid
                    </span>
                    <span className="text-lg font-bold text-primary">
                      {fmt(auction.myBidAmount)}
                    </span>
                  </div>
                </div>
              )}

              {/* Owner notice */}
              {isOwnListing && (
                <div className="pt-4 border-t border-neutral-8">
                  <div className="flex items-center gap-2 bg-primary/5 border border-primary/20 rounded-lg px-4 py-3">
                    <Tag className="w-4 h-4 text-primary shrink-0" />
                    <p className="text-sm text-primary font-medium">
                      You listed this auction — bidding is disabled.
                    </p>
                  </div>
                </div>
              )}

              {/* CTA — hidden on mobile (sticky bar handles it) */}
              {canBid && !isOwnListing && (
                <div className="hidden lg:block pt-4 space-y-2">
                  {bidError && (
                    <p className="text-xs text-error mb-3">{bidError}</p>
                  )}
                  <button
                    onClick={() => { setConfirmRemove(false); setBidModalOpen(true); }}
                    className="w-full py-3 text-base font-bold text-white bg-primary hover:bg-primary/90 rounded-lg transition-colors"
                  >
                    {auction.myBidAmount != null ? 'Update Bid' : 'Place Bid'}
                  </button>
                  {auction.myBidAmount != null && (
                    confirmRemove ? (
                      <div className="flex gap-2">
                        <button
                          onClick={handleRemoveBid}
                          disabled={removing}
                          className="flex-1 py-2 text-sm font-semibold text-white bg-error hover:bg-error/90 rounded-lg transition-colors disabled:opacity-50"
                        >
                          {removing ? 'Removing…' : 'Yes, Remove'}
                        </button>
                        <button
                          onClick={() => setConfirmRemove(false)}
                          className="flex-1 py-2 text-sm font-medium text-neutral-3 bg-neutral-8 hover:bg-neutral-7 rounded-lg transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmRemove(true)}
                        className="w-full py-2 text-sm font-medium text-error hover:text-error/80 hover:bg-error/5 rounded-lg transition-colors"
                      >
                        Remove Bid
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* ── Sticky mobile CTA ── */}
      {canBid && !isOwnListing && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-neutral-8 px-4 py-3">
          {confirmRemove ? (
            <div className="flex gap-2">
              <button
                onClick={handleRemoveBid}
                disabled={removing}
                className="flex-1 py-2.5 text-sm font-semibold text-white bg-error hover:bg-error/90 rounded-lg transition-colors disabled:opacity-50"
              >
                {removing ? 'Removing…' : 'Yes, Remove Bid'}
              </button>
              <button
                onClick={() => setConfirmRemove(false)}
                className="flex-1 py-2.5 text-sm font-medium text-neutral-3 bg-neutral-8 hover:bg-neutral-7 rounded-lg transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                {auction.myBidAmount != null ? (
                  <div>
                    <span className="text-[11px] text-neutral-4 uppercase tracking-wide font-medium block">
                      Your Bid
                    </span>
                    <span className="text-base font-bold text-primary">
                      {fmt(auction.myBidAmount)}
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-neutral-4 tabular-nums">
                    {time.hrs}h {time.min}m {time.sec}s
                  </div>
                )}
                {bidError && (
                  <p className="text-xs text-error mt-0.5">{bidError}</p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {auction.myBidAmount != null && (
                  <button
                    onClick={() => setConfirmRemove(true)}
                    className="py-2.5 px-3 text-sm font-medium text-error hover:bg-error/5 rounded-lg transition-colors"
                  >
                    Remove
                  </button>
                )}
                <button
                  onClick={() => setBidModalOpen(true)}
                  className="py-2.5 px-6 text-sm font-bold text-white bg-primary hover:bg-primary/90 rounded-lg transition-colors"
                >
                  {auction.myBidAmount != null ? 'Update Bid' : 'Place Bid'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Modals ── */}
      <BidModal
        open={bidModalOpen}
        onClose={() => setBidModalOpen(false)}
        current={auction.myBidAmount ?? 0}
        highestBid={isOpenBidAuction ? (openBids.find(b => b.isHighest)?.amount ?? 0) : undefined}
        minIncrement={isOpenBidAuction ? minIncrement : undefined}
        onSubmit={handlePlaceBid}
      />

      {bidSuccess && <BidSuccess onClose={() => setBidSuccess(false)} />}
    </>
  );
}
