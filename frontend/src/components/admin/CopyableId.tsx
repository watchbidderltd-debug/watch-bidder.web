"use client";

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

// Truncated id that shows the full value on hover and copies on click.
export default function CopyableId({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async (e: React.MouseEvent) => {
    // Stop the click bubbling to a wrapping row/card link.
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable (e.g. non-secure context) — ignore.
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      title={copied ? 'Copied!' : `${id} — click to copy`}
      className="group inline-flex max-w-full items-center gap-1.5 text-[12px] text-neutral-4 hover:text-primary transition-colors"
    >
      <span className="font-mono truncate">{id.slice(0, 8)}…</span>
      {copied ? (
        <Check size={13} className="shrink-0 text-success" />
      ) : (
        <Copy size={13} className="shrink-0 text-neutral-5 group-hover:text-primary" />
      )}
    </button>
  );
}
