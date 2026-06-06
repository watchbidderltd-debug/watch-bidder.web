import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// A server layout can read request headers but is never told its own URL, yet
// the auth guards there need the requested path to build /signin?next=<path>.
// Proxy is the one place that sees the URL, so it forwards path+query to the
// layout as an `x-pathname` request header. No auth logic lives here — the
// layouts still own the session and role checks.
export function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(
    'x-pathname',
    request.nextUrl.pathname + request.nextUrl.search,
  );
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ['/seller/:path*', '/dealer/:path*', '/admin/:path*'],
};
