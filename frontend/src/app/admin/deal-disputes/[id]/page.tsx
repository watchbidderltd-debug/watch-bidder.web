'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import { ArrowLeft, ShieldCheck, MessageSquare } from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';
import { fmtGbp } from '@/lib/inventory';
import { apiErrorMessage } from '@/lib/offers';

interface InternalNote {
  text: string;
  adminName: string;
  createdAt: string;
}

interface Message {
  id: string;
  senderId: string;
  text: string;
  type: string;
  createdAt: string;
}

interface Dispute {
  id: string;
  status: 'open' | 'resolved';
  issueCategory: string;
  description: string;
  preferredOutcome: string;
  additionalNotes: string | null;
  evidenceUrls: string[];
  createdAt: string;
  claimedBy: string | null;
  claimedByName: string | null;
  claimedByMe: boolean;
  internalNotes: InternalNote[];
  resolvedAt: string | null;
  resolutionNote: string | null;
  resolvedBy: string | null;
  submitterId: string;
  submitterName: string;
  dealId: string;
  agreedPrice: number;
  brand: string;
  model: string;
  reference: string;
  dealStatus: string;
  conversationId: string | null;
  ownerId: string;
  ownerName: string;
  buyerId: string;
  buyerName: string;
  messages: Message[];
}

function fmtTime(str: string) {
  return new Date(str).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminDealDisputeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [d, setD] = useState<Dispute | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [resolveNote, setResolveNote] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<Dispute>(`/admin/deal-disputes/${id}`);
      setD(data);
    } catch {
      setError('Dispute not found.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setError(apiErrorMessage(e, 'Action failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!d) {
    return (
      <div className="text-center py-20">
        <p className="text-base font-semibold text-black mb-3">
          {error || 'Dispute not found'}
        </p>
        <button
          onClick={() => router.push('/admin/deal-disputes')}
          className="text-sm font-semibold text-primary hover:text-primary/80"
        >
          Back to deal disputes
        </button>
      </div>
    );
  }

  const nameFor = (uid: string) =>
    uid === d.ownerId ? d.ownerName : uid === d.buyerId ? d.buyerName : 'User';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <button
        onClick={() => router.push('/admin/deal-disputes')}
        className="flex items-center gap-1.5 text-sm font-semibold text-neutral-4 hover:text-black transition-colors"
      >
        <ArrowLeft size={16} /> Deal disputes
      </button>

      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-black">
            {d.brand} {d.model}
          </h1>
          <p className="text-sm text-neutral-4 mt-0.5">{d.issueCategory}</p>
        </div>
        <StatusBadge status={d.status} />
      </div>

      {error && (
        <div className="bg-error/10 border border-error/20 rounded-lg p-3">
          <p className="text-sm text-error">{error}</p>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Left: dispute + deal */}
        <div className="space-y-6">
          <section className="bg-white border border-neutral-8 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-black uppercase tracking-wide">
              Deal
            </h2>
            <Row label="Agreed price" value={fmtGbp(d.agreedPrice)} />
            <Row label="Seller (owner)" value={d.ownerName} />
            <Row label="Buyer" value={d.buyerName} />
            <Row label="Deal status" value={d.dealStatus} />
            <Row label="Filed by" value={d.submitterName} />
          </section>

          <section className="bg-white border border-neutral-8 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-black uppercase tracking-wide">
              Dispute
            </h2>
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wide mb-1">
                Description
              </p>
              <p className="text-sm text-neutral-3 whitespace-pre-wrap">
                {d.description}
              </p>
            </div>
            <Row label="Preferred outcome" value={d.preferredOutcome} />
            {d.additionalNotes && (
              <div>
                <p className="text-[11px] text-neutral-5 uppercase tracking-wide mb-1">
                  Additional notes
                </p>
                <p className="text-sm text-neutral-3 whitespace-pre-wrap">
                  {d.additionalNotes}
                </p>
              </div>
            )}
            {d.evidenceUrls.length > 0 && (
              <div>
                <p className="text-[11px] text-neutral-5 uppercase tracking-wide mb-1.5">
                  Evidence
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {d.evidenceUrls.map((u) => (
                    <a
                      key={u}
                      href={u}
                      target="_blank"
                      rel="noreferrer"
                      className="aspect-square rounded-lg overflow-hidden border border-neutral-8"
                    >
                      <Image
                        src={u}
                        alt="evidence"
                        width={120}
                        height={120}
                        className="w-full h-full object-cover"
                      />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Admin workflow */}
          <section className="bg-white border border-neutral-8 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-black uppercase tracking-wide">
              Admin
            </h2>
            <p className="text-xs text-neutral-4">
              {d.claimedBy
                ? `Claimed by ${d.claimedByName ?? 'admin'}`
                : 'Unclaimed'}
            </p>

            {d.status === 'resolved' ? (
              <div className="bg-success/10 border border-success/20 rounded-lg p-3">
                <p className="text-sm font-semibold text-success">
                  Resolved by {d.resolvedBy}
                </p>
                {d.resolutionNote && (
                  <p className="text-xs text-neutral-4 mt-1">
                    {d.resolutionNote}
                  </p>
                )}
              </div>
            ) : (
              <>
                {!d.claimedByMe && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(() =>
                        api.post(`/admin/deal-disputes/${id}/claim`, {
                          force: !!d.claimedBy,
                        }),
                      )
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-neutral-7 text-sm font-semibold text-neutral-3 hover:bg-neutral-8 disabled:opacity-40"
                  >
                    {d.claimedBy ? 'Take over claim' : 'Claim dispute'}
                  </button>
                )}

                {d.claimedByMe && (
                  <>
                    <div>
                      <label className="text-[11px] text-neutral-5 uppercase tracking-wide block mb-1.5">
                        Resolution note
                      </label>
                      <textarea
                        value={resolveNote}
                        onChange={(e) => setResolveNote(e.target.value)}
                        rows={2}
                        placeholder="Outcome / note for both dealers..."
                        className="w-full border border-neutral-7 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary resize-none"
                      />
                    </div>
                    <button
                      disabled={busy}
                      onClick={() =>
                        run(() =>
                          api.post(`/admin/deal-disputes/${id}/resolve`, {
                            note: resolveNote.trim() || undefined,
                          }),
                        )
                      }
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 disabled:opacity-40"
                    >
                      <ShieldCheck size={15} /> Mark resolved
                    </button>
                  </>
                )}
              </>
            )}

            {/* Internal notes */}
            <div className="pt-3 border-t border-neutral-8 space-y-2">
              <p className="text-[11px] text-neutral-5 uppercase tracking-wide">
                Internal notes
              </p>
              {d.internalNotes.length === 0 && (
                <p className="text-xs text-neutral-5">No notes yet.</p>
              )}
              {d.internalNotes.map((n, i) => (
                <div key={i} className="bg-neutral-9 rounded-lg p-2.5">
                  <p className="text-sm text-neutral-3">{n.text}</p>
                  <p className="text-[11px] text-neutral-5 mt-1">
                    {n.adminName} · {fmtTime(n.createdAt)}
                  </p>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add internal note..."
                  className="flex-1 border border-neutral-7 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary"
                />
                <button
                  disabled={busy || !note.trim()}
                  onClick={() =>
                    run(async () => {
                      await api.post(`/admin/deal-disputes/${id}/notes`, {
                        text: note.trim(),
                      });
                      setNote('');
                    })
                  }
                  className="px-3 py-2 rounded-lg bg-neutral-8 text-sm font-semibold text-neutral-3 hover:bg-neutral-7 disabled:opacity-40"
                >
                  Add
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Right: conversation history */}
        <section className="bg-white border border-neutral-8 rounded-xl p-5">
          <h2 className="text-sm font-bold text-black uppercase tracking-wide mb-3 flex items-center gap-1.5">
            <MessageSquare size={15} /> Conversation
          </h2>
          {d.messages.length === 0 ? (
            <p className="text-sm text-neutral-5">No messages.</p>
          ) : (
            <div className="space-y-3 max-h-[600px] overflow-y-auto">
              {d.messages.map((m) => (
                <div key={m.id} className="bg-neutral-9 rounded-lg p-3">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <p className="text-xs font-semibold text-black">
                      {nameFor(m.senderId)}
                    </p>
                    <p className="text-[11px] text-neutral-5">
                      {fmtTime(m.createdAt)}
                    </p>
                  </div>
                  <p className="text-sm text-neutral-3 whitespace-pre-wrap">
                    {m.text}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-[11px] text-neutral-5 uppercase tracking-wide">
        {label}
      </p>
      <p className="text-sm font-semibold text-black text-right">{value}</p>
    </div>
  );
}
