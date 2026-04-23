import { NextRequest, NextResponse } from 'next/server';

const PROTECTED_PREFIXES = ['/seller', '/dealer', '/admin'];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));
  if (!isProtected) return NextResponse.next();

  let role: string | undefined;

  try {
    const res = await fetch(new URL('/api/auth/get-session', request.url), {
      headers: { cookie: request.headers.get('cookie') ?? '' },
    });
    if (res.ok) {
      const session = (await res.json()) as {
        user?: { role?: string };
      } | null;
      role = session?.user?.role ?? undefined;
    }
  } catch {
    // session fetch failed — treat as unauthenticated
  }

  if (!role) {
    return NextResponse.redirect(new URL('/signin', request.url));
  }

  if (role === 'dealer_pending') {
    return NextResponse.redirect(
      new URL('/register/pending-approval', request.url),
    );
  }

  if (role === 'dealer_rejected') {
    return NextResponse.redirect(
      new URL('/register/rejected-application', request.url),
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/seller/:path*', '/dealer/:path*', '/admin/:path*'],
};
