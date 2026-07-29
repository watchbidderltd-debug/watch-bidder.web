'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  Package,
  Pencil,
  Store,
  Check,
  MapPin,
  PackageX,
  Tag,
} from 'lucide-react';
import api from '@/lib/api';
import FavouriteButton from '@/components/inventory/FavouriteButton';
import MakeOfferModal from '@/components/inventory/MakeOfferModal';
import ListingPageLayout from '@/components/listing/ListingPageLayout';
import {
  fmtGbp,
  STATUS_META,
  type InventoryItemWithDealer,
  type UnavailableItem,
} from '@/lib/inventory';

type Response = InventoryItemWithDealer | UnavailableItem;

function isUnavailable(r: Response): r is UnavailableItem {
  return 'unavailable' in r && r.unavailable;
}

export default function InventoryItemDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<Response | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(0);
  const [offerOpen, setOfferOpen] = useState(false);

  useEffect(() => {
    api
      .get<Response>(`/dealer/inventory/${id}`)
      .then(({ data }) => {
        setData(data);
        // Track the view for the dashboard "Recently viewed" row. Skip the
        // dealer's own items; fire-and-forget so it never affects the page.
        const isOwn = !isUnavailable(data) && data.isOwner === true;
        if (!isOwn) {
          api
            .post('/dealer/recent-views', {
              itemType: 'inventory',
              itemId: id,
            })
            .catch(() => {});
        }
      })
      .catch(() => setError('This item could not be found.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
          <PackageX className="w-7 h-7 text-neutral-5" />
        </div>
        <p className="text-base font-semibold text-black mb-1">
          {error || 'Item not found'}
        </p>
        <button
          onClick={() => router.push('/dealer/inventory/browse')}
          className="mt-3 text-sm font-semibold text-primary hover:text-primary/80"
        >
          Back to browse
        </button>
      </div>
    );
  }

  // Sold/hidden item viewed by another dealer.
  if (isUnavailable(data)) {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
          <PackageX className="w-7 h-7 text-neutral-5" />
        </div>
        <p className="text-base font-semibold text-black mb-1">
          This item is no longer available
        </p>
        <p className="text-sm text-neutral-4 mb-4">
          It has been marked {STATUS_META[data.status].label.toLowerCase()} by
          the dealer.
        </p>
        <button
          onClick={() => router.push('/dealer/inventory/browse')}
          className="text-sm font-semibold text-primary hover:text-primary/80"
        >
          Browse other inventory
        </button>
      </div>
    );
  }

  const item = data;
  const meta = STATUS_META[item.status];

  const back = (
    <button
      onClick={() => router.back()}
      className="flex items-center gap-1.5 text-sm font-semibold text-neutral-4 hover:text-black transition-colors"
    >
      <ArrowLeft size={16} /> Back
    </button>
  );

  const gallery = (
    <>
      <div className="w-full aspect-[4/3] bg-neutral-8 rounded-xl overflow-hidden flex items-center justify-center">
        {item.photos[selected] ? (
          <Image
            src={item.photos[selected]}
            alt={`${item.brand} ${item.model}`}
            width={600}
            height={450}
            className="w-full h-full object-contain"
          />
        ) : (
          <Package className="w-12 h-12 text-neutral-6" />
        )}
      </div>
      {item.photos.length > 1 && (
        <div className="mt-3 grid grid-cols-5 gap-2">
          {item.photos.map((p, i) => (
            <button
              key={p}
              onClick={() => setSelected(i)}
              className={`aspect-square rounded-lg overflow-hidden border-2 transition-colors ${
                i === selected ? 'border-primary' : 'border-transparent'
              }`}
            >
              <Image
                src={p}
                alt=""
                width={100}
                height={100}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </>
  );

  const badges = (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`text-xs font-semibold px-2.5 py-1 rounded-full ${meta.badge}`}
      >
        {meta.label}
      </span>
    </div>
  );

  const title = (
    <div className="min-w-0">
      <h1 className="text-2xl font-bold text-black break-words">
        {item.brand} {item.model}
      </h1>
      {item.reference && (
        <p className="text-sm text-neutral-4 mt-1 break-words">
          Ref. {item.reference}
        </p>
      )}
    </div>
  );

  const dealerIdentity = (
    <Link
      href={`/dealer/inventory/browse?dealer=${item.dealerId}`}
      className="flex items-center gap-3 bg-white border border-neutral-8 rounded-xl px-4 py-3 hover:border-primary/40 transition-colors"
    >
      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
        <Store className="w-4 h-4 text-primary" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-black truncate">
          {item.dealerName}
        </p>
        {item.dealerLocation && (
          <p className="text-xs text-neutral-4 flex items-center gap-1">
            <MapPin size={11} /> {item.dealerLocation}
          </p>
        )}
      </div>
      <span className="text-xs font-semibold text-primary shrink-0">
        View stock
      </span>
    </Link>
  );

  const price = (
    <p className="text-3xl font-bold text-black">
      {item.askingPrice != null
        ? fmtGbp(item.askingPrice)
        : 'Price on application'}
    </p>
  );

  const primaryActions = item.isOwner ? (
    <Link
      href={`/dealer/inventory/${item.id}/edit`}
      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
    >
      <Pencil size={15} /> Edit item
    </Link>
  ) : (
    <div className="flex flex-wrap items-center gap-3">
      {item.status === 'available' && (
        <button
          onClick={() => setOfferOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
        >
          <Tag size={15} /> Make an offer
        </button>
      )}
      <FavouriteButton
        itemId={item.id}
        initialFavourited={item.favourited ?? false}
        variant="inline"
      />
    </div>
  );

  const itemSpecifics = (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {[
          { label: 'Condition', value: item.condition },
          { label: 'Year', value: item.year || '—' },
          { label: 'Serial', value: item.serial || '—' },
        ].map((s) => (
          <div key={s.label} className="min-w-0">
            <p className="text-[11px] text-neutral-5 uppercase tracking-wide font-medium mb-0.5">
              {s.label}
            </p>
            <p className="text-sm font-semibold text-black break-words">
              {s.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { label: 'Box', has: item.hasBox },
          { label: 'Papers', has: item.hasPapers },
        ].map((a) => (
          <span
            key={a.label}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full ${
              a.has
                ? 'bg-success/10 text-success'
                : 'bg-neutral-8 text-neutral-4'
            }`}
          >
            {a.has && <Check size={12} />}
            {a.has ? `With ${a.label.toLowerCase()}` : `No ${a.label.toLowerCase()}`}
          </span>
        ))}
      </div>
    </div>
  );

  const description = item.description ? (
    <div>
      <p className="text-[11px] text-neutral-5 uppercase tracking-wide font-medium mb-1">
        Description
      </p>
      <p className="text-sm text-neutral-3 whitespace-pre-line break-words">
        {item.description}
      </p>
    </div>
  ) : null;

  return (
    <>
      <ListingPageLayout
        back={back}
        gallery={gallery}
        badges={badges}
        title={title}
        dealerIdentity={dealerIdentity}
        price={price}
        primaryActions={primaryActions}
        itemSpecifics={itemSpecifics}
        description={description}
      />

      {!item.isOwner && (
        <MakeOfferModal
          open={offerOpen}
          onClose={() => setOfferOpen(false)}
          itemId={item.id}
          brand={item.brand}
          model={item.model}
          askingPrice={item.askingPrice}
        />
      )}
    </>
  );
}
