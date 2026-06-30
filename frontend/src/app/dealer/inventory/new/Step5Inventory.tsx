'use client';

import { Watch } from 'lucide-react';
import {
  INVENTORY_STATUSES,
  STATUS_META,
  type InventoryStatus,
} from '@/lib/inventory';
import type { ListingFormData } from '../../../seller/listings/new/ListingFlow';

const STATUS_HELP: Record<InventoryStatus, string> = {
  available: 'Visible to other dealers and open to offers.',
  reserved: 'Held for a buyer — hidden from other dealers.',
  sold: 'No longer for sale — hidden from other dealers.',
  hidden: 'Kept private — only you can see it.',
};

interface Props {
  formData: ListingFormData;
  askingPrice: number | null;
  status: InventoryStatus;
  onAskingPriceChange: (v: number | null) => void;
  onStatusChange: (s: InventoryStatus) => void;
  firstPhoto?: string;
}

export default function Step5Inventory({
  formData,
  askingPrice,
  status,
  onAskingPriceChange,
  onStatusChange,
  firstPhoto,
}: Props) {
  const { brand, model, reference, condition } = formData;

  return (
    <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
      {/* left: controls */}
      <div className="flex-1">
        {/* asking price */}
        <div className="mb-8">
          <h3 className="text-base font-semibold text-black mb-1">
            Asking Price{' '}
            <span className="font-normal text-neutral-5">(optional)</span>
          </h3>
          <p className="text-sm text-neutral-4 mb-4">
            Shown to other dealers. Leave blank to list as &ldquo;on
            application&rdquo;.
          </p>
          <div className="flex items-center gap-2 bg-white border border-neutral-7 rounded-lg px-3 py-2.5 max-w-50 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
            <span className="text-sm font-bold text-neutral-4">£</span>
            <input
              type="text"
              inputMode="numeric"
              value={askingPrice ? askingPrice.toLocaleString('en-GB') : ''}
              placeholder="e.g. 8,500"
              onChange={(e) => {
                const digits = e.target.value.replace(/[^0-9]/g, '');
                const num = parseInt(digits, 10);
                onAskingPriceChange(
                  !digits || isNaN(num) || num <= 0 ? null : num,
                );
              }}
              className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-black outline-none"
            />
          </div>
        </div>

        {/* availability */}
        <div>
          <h3 className="text-base font-semibold text-black mb-1">
            Availability
          </h3>
          <p className="text-sm text-neutral-4 mb-4">
            Control who can see this item. You can change it any time.
          </p>
          <div className="flex flex-col gap-2">
            {INVENTORY_STATUSES.map((s) => {
              const selected = status === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => onStatusChange(s)}
                  className={`flex items-center gap-3 border rounded-xl px-4 py-3 text-left transition-colors ${
                    selected
                      ? 'border-primary bg-primary/5'
                      : 'border-neutral-7 bg-white hover:border-neutral-5'
                  }`}
                >
                  <span
                    className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full ${STATUS_META[s].badge}`}
                  >
                    {STATUS_META[s].label}
                  </span>
                  <span className="text-xs text-neutral-4">{STATUS_HELP[s]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* right: summary */}
      <div className="w-full lg:w-[340px] lg:flex-shrink-0 bg-white border border-neutral-7 rounded-xl p-5 md:p-6 h-fit lg:sticky lg:top-6">
        <h3 className="text-base font-semibold text-black mb-5">Item Summary</h3>
        <div className="w-full h-36 bg-neutral-8 rounded-lg overflow-hidden mb-5 flex items-center justify-center">
          {firstPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={firstPhoto}
              alt="Watch"
              className="w-full h-full object-contain"
            />
          ) : (
            <Watch className="w-10 h-10 text-neutral-5" />
          )}
        </div>

        <div className="flex flex-col gap-4 text-sm">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-0.5">
                Model
              </p>
              <p className="font-semibold text-black text-sm">
                {brand} {model || '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-0.5">
                Reference
              </p>
              <p className="font-semibold text-black text-sm">
                {reference || '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-0.5">
                Condition
              </p>
              <p className="font-semibold text-black text-sm">{condition}</p>
            </div>
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-0.5">
                Status
              </p>
              <p className="font-semibold text-black text-sm">
                {STATUS_META[status].label}
              </p>
            </div>
          </div>

          <div className="border-t border-neutral-8 pt-3">
            <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-1">
              Asking Price
            </p>
            <p className="text-lg font-bold text-black">
              {askingPrice
                ? `£${askingPrice.toLocaleString()}`
                : 'On application'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
