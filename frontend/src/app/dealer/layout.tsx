import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import DealerNav from '@/components/layout/DealerNav';

export default async function DealerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) redirect('/signin');
  if (session.user.role !== 'dealer') redirect('/signin');

  return (
    <div className="min-h-screen bg-neutral-9 font-montserrat">
      <DealerNav />
      <main className="max-w-[1200px] mx-auto px-4 md:px-8 py-6 md:py-10">
        {children}
      </main>
    </div>
  );
}
