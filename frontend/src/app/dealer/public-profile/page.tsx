import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import DealerPublicProfile from '@/components/dealer/DealerPublicProfile';

// The dealer's own public profile — the page others see at
// /dealer/directory/[id]. Reuses DealerPublicProfile so the view is identical,
// but drops the inventory/review signposts (owner doesn't need to review
// himself or browse his own stock from here).
export default async function DealerPublicProfilePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/signin');

  return (
    <DealerPublicProfile
      dealerId={session.user.id}
      backHref="/dealer/dashboard"
    />
  );
}