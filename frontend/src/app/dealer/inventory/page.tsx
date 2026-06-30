'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Plus,
  Package,
  Pencil,
  Trash2,
  Store,
  Heart,
  Loader2,
} from 'lucide-react';
import api from '@/lib/api';
import {
  fmtGbp,
  STATUS_META,
  type InventoryItem,
} from '@/lib/inventory';

export default function MyStockPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const load = () => {
    api
      .get<InventoryItem[]>('/dealer/inventory/mine')
      .then(({ data }) => setItems(data))
      .catch(() => setFetchError('Failed to load your inventory. Please refresh.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleDelete = async (id: string) => {
    setDeleting(id);
    try {
      await api.delete(`/dealer/inventory/${id}`);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch {
      setFetchError('Failed to remove item. Please try again.');
    } finally {
      setDeleting(null);
      setConfirmId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-black">My Stock</h1>
          <p className="text-sm text-neutral-4 mt-1">
            {loading
              ? 'Loading…'
              : `${items.length} item${items.length !== 1 ? 's' : ''} in your inventory`}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/dealer/inventory/wishlist"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-7 bg-white text-sm font-semibold text-neutral-3 hover:border-neutral-5 transition-colors"
          >
            <Heart size={15} /> Saved
          </Link>
          <Link
            href="/dealer/inventory/browse"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-7 bg-white text-sm font-semibold text-neutral-3 hover:border-neutral-5 transition-colors"
          >
            <Store size={15} /> Browse inventory
          </Link>
          <Link
            href="/dealer/inventory/new"
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            <Plus size={15} /> Add item
          </Link>
        </div>
      </div>

      {fetchError && (
        <div className="rounded-xl border border-error/20 bg-error/5 px-6 py-4 text-sm text-error">
          {fetchError}
        </div>
      )}

      {/* ── Loading ── */}
      {loading && (
        <div className="flex items-center justify-center py-32">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* ── Empty ── */}
      {!loading && items.length === 0 && (
        <div className="text-center py-16">
          <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
            <Package className="w-7 h-7 text-neutral-5" />
          </div>
          <p className="text-base font-semibold text-black mb-1">
            Your inventory is empty
          </p>
          <p className="text-sm text-neutral-4 mb-4">
            Add a watch to your stock — it stays listed until you remove it.
          </p>
          <Link
            href="/dealer/inventory/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            <Plus size={15} /> Add your first item
          </Link>
        </div>
      )}

      {/* ── Grid ── */}
      {!loading && items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => {
            const meta = STATUS_META[item.status];
            return (
              <div
                key={item.id}
                className="bg-white border border-neutral-8 rounded-xl overflow-hidden flex flex-col"
              >
                <Link
                  href={`/dealer/inventory/${item.id}`}
                  className="block w-full aspect-[4/3] bg-neutral-8 flex items-center justify-center overflow-hidden"
                >
                  {item.photos[0] ? (
                    <Image
                      src={item.photos[0]}
                      alt={`${item.brand} ${item.model}`}
                      width={400}
                      height={300}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <Package className="w-10 h-10 text-neutral-6" />
                  )}
                </Link>

                <div className="p-4 flex flex-col gap-3 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/dealer/inventory/${item.id}`} className="min-w-0">
                      <h3 className="text-sm font-bold text-black leading-tight truncate hover:text-primary transition-colors">
                        {item.brand} {item.model}
                      </h3>
                      {item.reference && (
                        <p className="text-xs text-neutral-5 mt-0.5 truncate">
                          {item.reference}
                        </p>
                      )}
                    </Link>
                    <span
                      className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full ${meta.badge}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  <div className="text-sm">
                    <p className="text-[11px] text-neutral-5 uppercase tracking-wide font-medium">
                      Asking price
                    </p>
                    <p className="font-bold text-black">
                      {item.askingPrice != null
                        ? fmtGbp(item.askingPrice)
                        : 'On application'}
                    </p>
                  </div>

                  {/* actions */}
                  <div className="mt-auto pt-2 flex items-center gap-2">
                    <Link
                      href={`/dealer/inventory/${item.id}/edit`}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-7 text-sm font-semibold text-neutral-3 hover:bg-neutral-9 transition-colors"
                    >
                      <Pencil size={14} /> Edit
                    </Link>
                    {confirmId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleDelete(item.id)}
                          disabled={deleting === item.id}
                          className="px-3 py-2 rounded-lg bg-error text-white text-sm font-semibold hover:bg-error/90 transition-colors flex items-center gap-1.5"
                        >
                          {deleting === item.id && (
                            <Loader2 size={14} className="animate-spin" />
                          )}
                          Confirm
                        </button>
                        <button
                          onClick={() => setConfirmId(null)}
                          className="px-3 py-2 rounded-lg border border-neutral-7 text-sm font-semibold text-neutral-3 hover:bg-neutral-9 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmId(item.id)}
                        className="flex items-center justify-center px-3 py-2 rounded-lg border border-neutral-7 text-error hover:bg-error/5 transition-colors"
                        aria-label="Remove item"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
