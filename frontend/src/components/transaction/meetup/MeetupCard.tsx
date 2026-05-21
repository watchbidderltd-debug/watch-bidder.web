'use client';

import { useState, useRef } from 'react';
import {
  MapPin,
  CheckCircle,
  XCircle,
  Clock,
  CalendarPlus,
  Calendar,
  Send,
  X,
} from 'lucide-react';
import type { Transaction, Role } from '../types';
import { Card } from '../common/Card';

const PLACES_AUTOCOMPLETE_URL =
  'https://places.googleapis.com/v1/places:autocomplete';

export function MeetupCard({
  role,
  tx,
  onUpdate,
}: {
  role: Role;
  tx: Transaction;
  onUpdate: (data: Partial<Transaction>) => Promise<void>;
}) {
  const [locationText, setLocationText] = useState('');
  const [locationSelected, setLocationSelected] = useState(false);
  const [predictions, setPredictions] = useState<
    { placeId: string; description: string }[]
  >([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [showing, setShowing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showAcceptConfirm, setShowAcceptConfirm] = useState(false);
  const [showDeclineConfirm, setShowDeclineConfirm] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const proposal = tx.meetupProposal;
  const confirmed = !!tx.meetupDetails;
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY ?? '';
  const todayDate = new Date().toISOString().split('T')[0];

  const searchPlaces = async (value: string) => {
    if (!apiKey || !value.trim()) {
      setPredictions([]);
      setShowDropdown(false);
      return;
    }
    try {
      const res = await fetch(PLACES_AUTOCOMPLETE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'suggestions.placePrediction.placeId,suggestions.placePrediction.text',
        },
        body: JSON.stringify({
          input: value,
          includedRegionCodes: ['gb'],
          languageCode: 'en',
        }),
      });
      if (!res.ok) {
        setPredictions([]);
        setShowDropdown(false);
        return;
      }
      const json = (await res.json()) as {
        suggestions?: Array<{
          placePrediction?: { placeId?: string; text?: { text?: string } };
        }>;
      };
      const next = (json.suggestions ?? [])
        .map((s) => ({
          placeId: s.placePrediction?.placeId ?? '',
          description: s.placePrediction?.text?.text ?? '',
        }))
        .filter((s) => s.placeId)
        .slice(0, 5);
      setPredictions(next);
      setShowDropdown(next.length > 0);
    } catch {
      setPredictions([]);
      setShowDropdown(false);
    }
  };

  const handleLocationChange = (v: string) => {
    setLocationText(v);
    setLocationSelected(false);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => searchPlaces(v), 300);
  };

  const selectPrediction = (desc: string) => {
    setLocationText(desc);
    setLocationSelected(true);
    setPredictions([]);
    setShowDropdown(false);
  };

  const resetForm = () => {
    setLocationText('');
    setLocationSelected(false);
    setPredictions([]);
    setShowDropdown(false);
    setDate('');
    setTime('');
    setShowing(false);
  };

  // Confirmed state
  if (confirmed) {
    return (
      <Card title="Arrange Meetup" icon={MapPin}>
        <div className="flex items-center gap-3">
          <CheckCircle size={16} className="text-success shrink-0" />
          <div className="flex-1">
            <span className="text-sm font-semibold text-black">
              {tx.meetupDetails!.location}
            </span>
            <span className="text-xs text-neutral-5 ml-2">
              {tx.meetupDetails!.dateTime}
            </span>
          </div>
          <span className="text-[11px] font-semibold text-success bg-success/10 px-2 py-0.5 rounded-full">
            Confirmed
          </span>
        </div>
      </Card>
    );
  }

  // Pending proposal state
  if (proposal && proposal.status === 'pending') {
    const isProposer = proposal.proposedBy === role;
    return (
      <>
        {showAcceptConfirm && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={() => !saving && setShowAcceptConfirm(false)}
          >
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div
              className="relative bg-white rounded-2xl w-full max-w-md shadow-2xl p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-lg font-semibold text-black mb-2">
                Accept this meetup proposal?
              </h2>
              <p className="text-sm text-neutral-4 mb-3">
                You are confirming the meetup at{' '}
                <span className="font-semibold text-black">
                  {proposal.location}
                </span>{' '}
                on{' '}
                <span className="font-semibold text-black">
                  {proposal.dateTime}
                </span>
                .
              </p>
              <p className="text-sm text-amber-700 mb-5">
                Step 3 (Arrange Meetup) will be marked complete and you will
                move to Verify &amp; Complete.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  disabled={saving}
                  onClick={() => setShowAcceptConfirm(false)}
                  className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  disabled={
                    saving || !!tx.disputeRaisedAt || tx.status === 'frozen'
                  }
                  onClick={async () => {
                    setSaving(true);
                    await onUpdate({
                      meetupDetails: {
                        location: proposal.location,
                        dateTime: proposal.dateTime,
                      },
                      meetupProposal: { ...proposal, status: 'accepted' },
                      status: 'verify_watch',
                    });
                    setShowAcceptConfirm(false);
                    setSaving(false);
                  }}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-success rounded-lg hover:bg-success/90 transition-colors disabled:opacity-50"
                >
                  Yes, Accept
                </button>
              </div>
            </div>
          </div>
        )}

        {showDeclineConfirm && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={() => !saving && setShowDeclineConfirm(false)}
          >
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div
              className="relative bg-white rounded-2xl w-full max-w-md shadow-2xl p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-lg font-semibold text-black mb-2">
                Decline this meetup proposal?
              </h2>
              <p className="text-sm text-neutral-4 mb-3">
                This proposal will be closed and the seller will be asked to
                propose a new meetup.
              </p>
              <p className="text-sm text-amber-700 mb-5">
                You can continue once a new proposal is sent.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  disabled={saving}
                  onClick={() => setShowDeclineConfirm(false)}
                  className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  disabled={
                    saving || !!tx.disputeRaisedAt || tx.status === 'frozen'
                  }
                  onClick={async () => {
                    setSaving(true);
                    await onUpdate({
                      meetupProposal: { ...proposal, status: 'declined' },
                    });
                    setShowDeclineConfirm(false);
                    setSaving(false);
                  }}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-error rounded-lg hover:bg-error/90 transition-colors disabled:opacity-50"
                >
                  Yes, Decline
                </button>
              </div>
            </div>
          </div>
        )}

        <Card title="Arrange Meetup" icon={MapPin}>
          <div className="flex items-center gap-3 mb-4">
            <MapPin size={14} className="text-primary shrink-0" />
            <span className="text-sm font-semibold text-black">
              {proposal.location}
            </span>
            <span className="text-xs text-neutral-5 ml-1">
              {proposal.dateTime}
            </span>
          </div>
          {isProposer ? (
            <div className="flex items-center gap-2 text-xs text-accent-orange font-medium">
              <Clock size={14} />
              Proposal sent — awaiting dealer response
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                disabled={
                  saving || !!tx.disputeRaisedAt || tx.status === 'frozen'
                }
                onClick={() => setShowAcceptConfirm(true)}
                className="bg-success text-white text-xs font-semibold px-4 py-2 rounded-lg hover:bg-success/90 transition-colors flex items-center gap-1.5 disabled:opacity-60"
              >
                <CheckCircle size={14} /> Accept
              </button>
              <button
                disabled={
                  saving || !!tx.disputeRaisedAt || tx.status === 'frozen'
                }
                onClick={() => setShowDeclineConfirm(true)}
                className="border border-error text-error text-xs font-semibold px-4 py-2 rounded-lg hover:bg-error/5 transition-colors flex items-center gap-1.5 disabled:opacity-60"
              >
                <XCircle size={14} /> Decline
              </button>
            </div>
          )}
        </Card>
      </>
    );
  }

  // Declined proposal state
  if (proposal && proposal.status === 'declined') {
    if (role === 'dealer') {
      return (
        <Card title="Arrange Meetup" icon={MapPin}>
          <div className="flex items-start gap-3">
            <XCircle size={16} className="text-error shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-black mb-1">
                Proposal declined
              </p>
              <p className="text-xs text-neutral-4">
                Waiting for seller to propose a new meetup slot.
              </p>
            </div>
          </div>
        </Card>
      );
    }
  }

  // No proposal yet — dealer sees waiting, seller sees CTA
  if (role === 'dealer') {
    return (
      <Card title="Arrange Meetup" icon={MapPin}>
        <div className="text-center py-4">
          <div className="w-10 h-10 bg-neutral-9 rounded-full flex items-center justify-center mx-auto mb-3">
            <MapPin size={20} className="text-neutral-5" />
          </div>
          <p className="text-sm font-medium text-black mb-1">
            Waiting for seller to propose a meetup
          </p>
          <p className="text-xs text-neutral-4">
            The seller will propose a location and time for the handover.
          </p>
        </div>
      </Card>
    );
  }

  const isDeclined = proposal?.status === 'declined';
  const canSubmit =
    (!locationSelected && !!apiKey ? false : !!locationText.trim()) &&
    !!date &&
    !!time;

  return (
    <>
      {/* Proposal modal */}
      {showing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={resetForm}
        >
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
          <div
            className="relative bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-primary/5 px-6 py-5 border-b border-neutral-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <CalendarPlus className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-black">
                      Schedule Meetup
                    </h2>
                    <p className="text-xs text-neutral-4">
                      Propose a time and place to meet
                    </p>
                  </div>
                </div>
                <button
                  onClick={resetForm}
                  className="p-2 hover:bg-neutral-8 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-neutral-4" />
                </button>
              </div>
            </div>
            {/* Body */}
            <div className="px-6 py-5 space-y-5">
              {/* Location */}
              <div className="relative">
                <label className="flex items-center gap-2 text-sm font-semibold text-black mb-2">
                  <MapPin className="w-4 h-4 text-primary" />
                  Meeting Location
                </label>
                <input
                  type="text"
                  value={locationText}
                  onChange={(e) => handleLocationChange(e.target.value)}
                  onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                  placeholder="Search for a location…"
                  className="w-full bg-white border border-neutral-7 rounded-xl px-4 py-3 text-sm text-black placeholder:text-neutral-5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
                {showDropdown && (
                  <ul className="absolute z-10 mt-1 w-full bg-white border border-neutral-7 rounded-lg shadow-md overflow-hidden">
                    {predictions.map((p) => (
                      <li
                        key={p.placeId}
                        onMouseDown={() => selectPrediction(p.description)}
                        className="px-3 py-2.5 text-sm text-black hover:bg-neutral-9 cursor-pointer border-b border-neutral-8 last:border-0"
                      >
                        {p.description}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="text-[11px] text-neutral-5 mt-1.5">
                  {apiKey
                    ? "Choose a safe, public location like a jeweller's office or bank lobby."
                    : 'Google Places not configured — free-text in dev.'}
                </p>
              </div>
              {/* Date */}
              <div>
                <label className="flex items-center gap-2 text-sm font-semibold text-black mb-2">
                  <Calendar className="w-4 h-4 text-primary" />
                  Date
                </label>
                <input
                  type="date"
                  value={date}
                  min={todayDate}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-white border border-neutral-7 rounded-xl px-4 py-3 text-sm text-black focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
              </div>
              {/* Time */}
              <div>
                <label className="flex items-center gap-2 text-sm font-semibold text-black mb-2">
                  <Clock className="w-4 h-4 text-primary" />
                  Time
                </label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {[
                    '10:00',
                    '12:00',
                    '14:00',
                    '16:00',
                    '17:00',
                    '18:00',
                    '19:00',
                    '20:00',
                  ].map((t) => (
                    <button
                      key={t}
                      onClick={() => setTime(t)}
                      className={`py-2.5 rounded-lg text-sm font-medium transition-all ${time === t ? 'bg-primary text-white shadow-sm' : 'bg-neutral-9 text-neutral-3 hover:bg-neutral-8'}`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-neutral-5 mb-1">
                  Or enter a custom time:
                </p>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full bg-white border border-neutral-7 rounded-xl px-4 py-2.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
              </div>
            </div>
            {/* Footer */}
            <div className="px-6 py-4 border-t border-neutral-8 bg-neutral-9/50 flex gap-3">
              <button
                onClick={resetForm}
                className="flex-1 py-3 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-xl hover:bg-neutral-8 transition-colors"
              >
                Cancel
              </button>
              <button
                disabled={
                  saving ||
                  !canSubmit ||
                  !!tx.disputeRaisedAt ||
                  tx.status === 'frozen'
                }
                onClick={async () => {
                  const readableDate = new Date(
                    `${date}T${time}`,
                  ).toLocaleDateString('en-GB', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  });
                  const dateTimeStr = `${readableDate} at ${time}`;
                  setSaving(true);
                  await onUpdate({
                    meetupProposal: {
                      location: locationText,
                      dateTime: dateTimeStr,
                      proposedBy: role,
                      status: 'pending',
                    },
                  });
                  setSaving(false);
                  resetForm();
                }}
                className="flex-1 py-3 text-sm font-semibold text-white bg-primary rounded-xl hover:bg-primary/90 disabled:opacity-40 transition-colors flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                {saving ? 'Sending…' : 'Send Proposal'}
              </button>
            </div>
          </div>
        </div>
      )}
      <Card title="Arrange Meetup" icon={MapPin}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-sm text-neutral-4">
            {isDeclined
              ? 'Dealer declined. Please propose a new meetup slot.'
              : 'Propose a time and place to meet the dealer.'}
          </p>
          <button
            disabled={!!tx.disputeRaisedAt || tx.status === 'frozen'}
            onClick={() => setShowing(true)}
            className="bg-primary text-white text-sm font-semibold px-5 py-2 rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2 shrink-0 disabled:opacity-60"
          >
            <CalendarPlus size={14} />
            {isDeclined ? 'Propose a New Meetup' : 'Propose a Meeting'}
          </button>
        </div>
      </Card>
    </>
  );
}
