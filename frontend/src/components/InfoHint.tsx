'use client';

import { useState, useRef, useEffect } from 'react';
import { Info } from 'lucide-react';

// A tap-friendly information hint: an "i" icon that toggles a small popover on
// click. Unlike a `title` tooltip this works on touch devices (no hover), while
// still being usable with a click on desktop. Closes on outside click or Escape.
//
// The popover anchors to whichever side keeps it on screen: if the icon sits in
// the right half of the viewport it extends leftward (right-aligned), otherwise
// rightward. Width is also capped to the viewport so it can never cause a
// horizontal scroll on mobile.
export default function InfoHint({
  children,
  label = 'More information',
  size = 14,
  className = '',
}: {
  children: React.ReactNode;
  label?: string;
  size?: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setAlignRight(rect.left + rect.width / 2 > window.innerWidth / 2);
    }
    setOpen((o) => !o);
  };

  return (
    <span ref={ref} className={`relative inline-flex ${className}`}>
      <button
        ref={btnRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={toggle}
        className="inline-flex items-center justify-center text-neutral-5 hover:text-neutral-3 transition-colors align-middle"
      >
        <Info size={size} className="shrink-0" />
      </button>
      {open && (
        <span
          role="tooltip"
          className={`absolute z-50 top-full mt-1.5 w-60 max-w-[calc(100vw-1.5rem)] rounded-lg bg-black text-white text-xs font-normal leading-relaxed px-3 py-2 shadow-lg ${
            alignRight ? 'right-0' : 'left-0'
          }`}
        >
          {children}
        </span>
      )}
    </span>
  );
}
