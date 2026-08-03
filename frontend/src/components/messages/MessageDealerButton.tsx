'use client';

import { MessageSquare } from 'lucide-react';
import type { OpenConversation } from './useOpenConversation';

/**
 * Presentational "Message" control. State and the API call live in
 * useOpenConversation, so the listing's dealer block and the quick-view sheet
 * render the same button with the same labels and the same disabled behaviour.
 *
 * 'sheet' is the padded button in the quick-view footer; 'inline' is the
 * lighter one in the dealer block's action row, sized to sit beside a text
 * link rather than another button.
 */

interface MessageDealerButtonProps extends OpenConversation {
  variant?: 'sheet' | 'inline';
}

export default function MessageDealerButton({
  busy,
  open,
  variant = 'sheet',
}: MessageDealerButtonProps) {
  const className =
    variant === 'inline'
      ? 'inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline disabled:opacity-50 disabled:no-underline'
      : 'inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-neutral-7 text-neutral-3 text-sm font-semibold hover:bg-neutral-8 transition-colors disabled:opacity-50';

  return (
    <button type="button" onClick={open} disabled={busy} className={className}>
      <MessageSquare size={variant === 'inline' ? 13 : 15} />{' '}
      {busy ? 'Opening…' : 'Message'}
    </button>
  );
}
