"use client";

import { useRouter } from 'next/navigation';
import { signOut } from '@/lib/auth-client';

export default function SignOutButton() {
  const router = useRouter();

  const handleSignOut = async () => {
    await signOut();
    router.push('/signin');
  };

  return (
    <button
      onClick={handleSignOut}
      className="inline-flex flex-1 items-center justify-center rounded-lg bg-primary px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-primary/90"
    >
      Sign Out
    </button>
  );
}
