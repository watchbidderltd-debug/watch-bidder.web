import React from 'react';

/**
 * Module 7 of the listing page: the watch's key details as one scannable
 * block, rendered from an ordered array of rows.
 *
 * Label left, value right, one field per row. At `sm` the grid goes to two
 * columns and each column reads as its own stack of rows — the `gap-x-8`
 * gutter separates them, so no vertical rule is needed.
 *
 * OMISSION IS THE CALLER'S CALL. Falsy entries are dropped, so a page writes
 * `item.reference && { … }` and the empty-string case disappears on its own.
 * That is how this data models "absent": reference, serial and year are all
 * non-null TEXT columns defaulting to '' (see lib/inventory.ts), never null.
 *
 * A field whose absence is itself information — box and papers — must NOT be
 * omitted. The caller passes the resolved wording ('Not included') plus
 * `muted`, so the row always carries a value and never needs an escape hatch.
 */
export interface SpecRow {
  label: string;
  /** ReactNode, not string: the auction surfaces render pills in this slot. */
  value: React.ReactNode;
  /** Greys the value, so a negative reads as answered rather than missing. */
  muted?: boolean;
}

/**
 * `''` belongs in this union: `item.reference && { … }` has type
 * `'' | SpecRow`, and `''` is not assignable to `false | null | undefined`.
 */
export type MaybeSpecRow = SpecRow | '' | false | null | undefined;

export default function ItemSpecifics({
  title = 'Watch Details',
  rows,
}: {
  title?: string;
  rows: MaybeSpecRow[];
}) {
  // Tests the ROW OBJECT, never the value. Testing a ReactNode for truthiness
  // misfires in both directions — `<span />` is truthy but renders nothing (the
  // trap ListingPageLayout's header warns about) and a legitimate `0` is falsy.
  // An object is unambiguously truthy. The predicate signature is what narrows;
  // a bare `.filter(Boolean)` leaves the falsy members in the type.
  const visible = rows.filter((r): r is SpecRow => Boolean(r));

  // Null, not an empty card: ListingPageLayout spaces its modules with
  // `space-y-6`, so an always-rendered wrapper still emits a gap for a module
  // holding nothing. Same guard as ListingActionGroup.
  if (visible.length === 0) return null;

  return (
    <div className="bg-white border border-neutral-8 rounded-xl p-5">
      <h2 className="text-base font-semibold text-black mb-3">{title}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
        {visible.map(({ label, value, muted }) => (
          // border-b stays on every row, the last one included. `last:border-b-0`
          // would clear only the final DOM cell, which at `sm` is whichever
          // column an odd row count happened to land in — a rule under one half
          // of the closing line and not the other. Uniform is parity-independent.
          <div
            key={label}
            className="flex items-center justify-between gap-3 py-2.5 border-b border-neutral-8"
          >
            <span className="text-[11px] text-neutral-4 uppercase tracking-wide font-medium shrink-0">
              {label}
            </span>
            {/* min-w-0 and wrap-anywhere do different jobs and both are needed:
                min-w-0 lets the flex item shrink below its content width,
                wrap-anywhere lowers its min-content width so an unbroken
                60-character model cannot widen the row. Deliberately no
                `capitalize` — it renders a serial `r482910` as `R482910` and a
                reference `116610ln` as `116610Ln`, where the case is data. */}
            <span
              className={`text-sm font-medium min-w-0 text-right wrap-anywhere ${
                muted ? 'text-neutral-4' : 'text-black'
              }`}
            >
              {value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
