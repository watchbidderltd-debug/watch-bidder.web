'use client';

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';

/**
 * The listing's primary actions as one group with a fixed hierarchy, rendered
 * from an ordered array. Adding a fourth action later (the parked "confirm
 * watch") is one more entry — no layout change.
 *
 * Deliberately dumb: it owns the button recipes and nothing else. Every piece
 * of state — what is disabled, what a toggle currently reads — is decided by
 * the page and passed in, so the same array can drive both renders and they
 * cannot drift apart.
 */
export interface ListingAction {
  key: string;
  label: string;
  icon?: LucideIcon;
  /** Exactly one of these. `href` renders a Link, `onClick` a button. */
  onClick?: () => void;
  href?: string;
  tone: 'primary' | 'secondary' | 'tertiary';
  disabled?: boolean;
  /** Toggle that is currently on — tints a tertiary action and fills its icon. */
  active?: boolean;
  /** Shorter label for the mobile bar, where width is scarce. */
  barLabel?: string;
  /** Bar layout only: drop the label, keep it as the accessible name. */
  iconOnlyInBar?: boolean;
}

const TONE: Record<ListingAction['tone'], string> = {
  primary:
    'bg-primary text-white hover:bg-primary/90 disabled:hover:bg-primary',
  secondary:
    'border border-neutral-7 text-neutral-2 hover:bg-neutral-9 disabled:hover:bg-transparent',
  tertiary:
    'border border-neutral-7 text-neutral-3 hover:bg-neutral-9 disabled:hover:bg-transparent',
};

const TONE_ACTIVE =
  'border border-primary/30 bg-primary/5 text-primary hover:bg-primary/10';

export default function ListingActionGroup({
  actions,
  layout,
}: {
  actions: ListingAction[];
  layout: 'stack' | 'bar';
}) {
  if (actions.length === 0) return null;

  const bar = layout === 'bar';

  return (
    <div className={bar ? 'flex items-center gap-2' : 'space-y-2'}>
      {actions.map((a) => {
        const Icon = a.icon;
        const iconOnly = bar && a.iconOnlyInBar;
        const label = (bar && a.barLabel) || a.label;

        // In the bar the tertiary toggle shrinks to its icon so the purchase
        // and offer actions keep enough width to stay readable on a phone.
        const size = bar
          ? iconOnly
            ? 'shrink-0 w-11 h-11 justify-center'
            : 'flex-1 min-w-0 py-2.5 px-3 text-sm'
          : 'w-full py-3 px-4 text-sm';

        const className = [
          'inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-colors',
          'disabled:opacity-40 disabled:cursor-not-allowed',
          size,
          a.active && a.tone === 'tertiary' ? TONE_ACTIVE : TONE[a.tone],
        ].join(' ');

        const body = (
          <>
            {Icon && (
              <Icon
                size={16}
                className={`shrink-0 ${a.active ? 'fill-current' : ''}`}
              />
            )}
            {!iconOnly && <span className="truncate">{label}</span>}
          </>
        );

        if (a.href) {
          return (
            <Link
              key={a.key}
              href={a.href}
              className={className}
              aria-label={iconOnly ? label : undefined}
            >
              {body}
            </Link>
          );
        }

        return (
          <button
            key={a.key}
            type="button"
            onClick={a.onClick}
            disabled={a.disabled}
            aria-label={iconOnly ? label : undefined}
            aria-pressed={a.active}
            className={className}
          >
            {body}
          </button>
        );
      })}
    </div>
  );
}
