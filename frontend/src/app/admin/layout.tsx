import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import AdminNav from '@/components/layout/AdminNav';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) redirect('/signin');
  if (session.user.role !== 'admin') redirect('/signin');

  return (
    <div className="min-h-screen bg-neutral-9 font-montserrat">
      <AdminNav />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-6 md:py-8">
        {children}
      </main>
    </div>
  );
}
