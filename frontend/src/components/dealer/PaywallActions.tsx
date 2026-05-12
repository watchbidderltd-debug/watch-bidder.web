'use client';

import { useState } from 'react';
import { signOut } from '@/lib/auth-client';
import api from '@/lib/api';

interface Props {
  mode: 'subscribe' | 'portal';
  label: string;
}

export default function PaywallActions({ mode, label }: Props) {
  const [loading, setLoading] = useState(false);

  const handlePrimary = async () => {
    setLoading(true);
    try {
      const endpoint =
        mode === 'subscribe'
          ? '/stripe/subscription/checkout'
          : '/stripe/subscription/portal';
      const res = await api.post<{ url: string }>(endpoint);
      window.location.href = res.data.url;
    } catch {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    window.location.href = '/signin';
  };

  return (
    <div className="flex flex-col gap-3">
      <button
        onClick={handlePrimary}
        disabled={loading}
        className="w-full py-3.5 bg-primary text-white text-sm font-semibold tracking-wide hover:bg-primary/90 transition-colors disabled:opacity-60"
      >
        {loading ? 'Redirecting…' : label}
      </button>
      <button
        onClick={handleSignOut}
        className="w-full py-3 border border-neutral-7 text-sm font-medium text-neutral-3 hover:bg-neutral-9 transition-colors"
      >
        Sign out
      </button>
    </div>
  );
}
