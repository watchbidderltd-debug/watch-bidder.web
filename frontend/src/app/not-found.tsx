import Link from 'next/link';

export const metadata = {
  title: '404 - Page Not Found | Watch Bidder',
  description: 'The page you are looking for does not exist.',
};

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0f0d1b] px-6 py-12">
      <section className="w-full max-w-2xl rounded-3xl border border-white/10 bg-white/5 p-8 text-white backdrop-blur md:p-12">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/60">
          Error 404
        </p>

        <h1 className="mt-3 text-3xl font-semibold leading-tight md:text-5xl">
          This page is off the map.
        </h1>

        <p className="mt-4 max-w-xl text-sm text-white/70 md:text-base">
          The address you opened does not exist yet or was moved. Continue to
          sign in and return to the active areas of Watch Bidder.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/signin"
            className="inline-flex items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            Go to Sign In
          </Link>

          <Link
            href="/register"
            className="inline-flex items-center justify-center rounded-xl border border-white/25 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
          >
            Create Account
          </Link>
        </div>
      </section>
    </main>
  );
}
