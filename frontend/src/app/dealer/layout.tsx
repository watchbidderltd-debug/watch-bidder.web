import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import DealerNav from '@/components/layout/DealerNav';
import DealerPaywall from '@/components/dealer/DealerPaywall';

export default async function DealerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) redirect('/signin');
  if (session.user.role !== 'dealer') redirect('/signin');

  const h = await headers();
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
      <DealerNav />
      <main className="max-w-300 mx-auto px-4 md:px-8 py-6 md:py-10">
        {children}
      </main>
    </div>
  );
}
