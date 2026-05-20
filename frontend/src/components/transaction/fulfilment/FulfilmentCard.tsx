'use client';

import { useState } from 'react';
import { Truck, MapPin, CheckCircle } from 'lucide-react';
import type { Transaction, Role } from '../types';
import { Card } from '../common/Card';

export function FulfilmentCard({
  role,
  tx,
  onUpdate,
}: {
  role: Role;
  tx: Transaction;
  onUpdate: (data: Partial<Transaction>) => Promise<void>;
}) {
  const availableOptions = (['ship', 'meetup'] as const).filter((opt) =>
    opt === 'ship' ? tx.fulfilmentShip : tx.fulfilmentMeetup,
  );
  const [selected, setSelected] = useState<'ship' | 'meetup'>(
    availableOptions[0] ?? 'ship',
  );
  const [saving, setSaving] = useState(false);
  const method = tx.fulfilmentMethod;

  if (role === 'dealer') {
    return (
      <Card title="Fulfilment Method" icon={Truck}>
        {method ? (
          <div className="flex items-center gap-3 p-4 bg-neutral-9 rounded-lg">
            {method === 'ship' ? (
              <Truck size={20} className="text-primary" />
            ) : (
              <MapPin size={20} className="text-primary" />
            )}
            <div>
              <p className="text-sm font-semibold text-black">
                {method === 'ship' ? 'Ship by Post' : 'Meet in Person'}
              </p>
              <p className="text-xs text-neutral-5">Selected by seller</p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-neutral-5">
            Waiting for seller to select fulfilment method…
          </p>
        )}
      </Card>
    );
  }

  if (method) {
    return (
      <Card title="Fulfilment Method" icon={Truck}>
        <div className="flex items-center gap-3">
          {method === 'ship' ? (
            <Truck size={18} className="text-primary" />
          ) : (
            <MapPin size={18} className="text-primary" />
          )}
          <span className="text-sm font-semibold text-black">
            {method === 'ship' ? 'Ship by Post' : 'Meet in Person'}
          </span>
          <CheckCircle size={16} className="text-success ml-auto" />
        </div>
      </Card>
    );
  }

  return (
    <Card title="Fulfilment Method" icon={Truck}>
      <p className="text-sm text-neutral-4 mb-4">
        Choose how you&apos;d like to fulfil this transaction.
      </p>
      <div
        className={`grid gap-3 mb-4 ${availableOptions.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}
      >
        {availableOptions.map((opt) => (
          <button
            key={opt}
            onClick={() => setSelected(opt)}
            className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all ${
              selected === opt
                ? 'border-primary bg-primary/5'
                : 'border-neutral-7 hover:border-neutral-5'
            }`}
          >
            {opt === 'ship' ? (
              <Truck
                size={24}
                className={selected === opt ? 'text-primary' : 'text-neutral-5'}
              />
            ) : (
              <MapPin
                size={24}
                className={selected === opt ? 'text-primary' : 'text-neutral-5'}
              />
            )}
            <span className="text-sm font-semibold text-black">
              {opt === 'ship' ? 'Ship by Post' : 'Meet in Person'}
            </span>
            <span className="text-[11px] text-neutral-5">
              {opt === 'ship'
                ? 'Send via tracked courier'
                : 'Arrange a meetup'}
            </span>
          </button>
        ))}
      </div>
      <button
        disabled={saving || !!tx.disputeRaisedAt || tx.status === 'frozen'}
        onClick={async () => {
          setSaving(true);
          await onUpdate({
            fulfilmentMethod: selected,
            status: 'fulfilment_selected',
          });
          setSaving(false);
        }}
        className="w-full bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-60"
      >
        {saving ? 'Saving…' : 'Confirm Fulfilment Method'}
      </button>
    </Card>
  );
}
