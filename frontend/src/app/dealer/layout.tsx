import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { roleHome } from '@/lib/navigation';
import DealerLayoutClient from './DealerLayoutClient';
import DealerPaywall from '@/components/dealer/DealerPaywall';

export default async function DealerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const h = await headers();
  const session = await auth.api.getSession({ headers: h });

  if (!session) {
    const next = h.get('x-pathname') ?? '';
    redirect(`/signin?next=${encodeURIComponent(next)}`);
  }
  if (session.user.role !== 'dealer') redirect(roleHome(session.user.role));

  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

  const subRes = await fetch(`${apiUrl}/stripe/subscription/info`, {
    headers: { cookie: h.get('cookie') ?? '' },
    cache: 'no-store',
  });
  const { status, approvedAt, priceGbp, freeAccessEnabled } =
    await subRes.json() as {
      status: string | null;
      approvedAt: string | null;
      priceGbp: number | null;
      freeAccessEnabled: boolean;
    };

  if (status !== 'active' && !freeAccessEnabled) {
    return (
      <DealerPaywall
        status={status}
        approvedAt={approvedAt ? new Date(approvedAt) : null}
        priceGbp={priceGbp}
      />
    );
  }

  return (
    <div className="min-h-screen bg-neutral-9 font-montserrat">
      <DealerLayoutClient>{children}</DealerLayoutClient>
    </div>
  );
}
