import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { roleHome } from '@/lib/navigation';
import AdminNav from '@/components/layout/AdminNav';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  const session = await auth.api.getSession({ headers: h });

  if (!session) {
    const next = h.get('x-pathname') ?? '';
    redirect(`/signin?next=${encodeURIComponent(next)}`);
  }
  if (session.user.role !== 'admin') redirect(roleHome(session.user.role));

  return (
    <div className="min-h-screen bg-neutral-9 font-montserrat">
      <AdminNav />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-6 md:py-8">
        {children}
      </main>
    </div>
  );
}
