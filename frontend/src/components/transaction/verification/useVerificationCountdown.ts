'use client';

import { useState, useEffect } from 'react';

export function useVerificationCountdown(
  deliveredAt: string | null,
  pausedAt: string | null,
  pausedMs: number,
) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  if (!deliveredAt) return null;
  const activePausedMs = pausedAt ? now - new Date(pausedAt).getTime() : 0;
  const totalPausedMs = pausedMs + activePausedMs;
  const deadline =
    new Date(deliveredAt).getTime() + totalPausedMs + 48 * 60 * 60 * 1000;
  const remaining = deadline - now;
  if (remaining <= 0) return { hours: 0, minutes: 0 };
  const hours = Math.floor(remaining / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  return { hours, minutes };
}
