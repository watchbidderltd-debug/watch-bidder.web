// Shared post-auth navigation rules.
//
// Two distinct redirect situations exist and must not be conflated:
//   - no session        → send to /signin, remembering where they wanted to go
//   - wrong role        → already authenticated, send to THEIR own home
//
// `roleHome` is the single source of truth for each role's landing page, used by
// both the layout guards (wrong-role redirect) and the sign-in form (default
// destination). `safeNext` decides whether a remembered deep link may be
// followed after login — only when it belongs to the logged-in role's own area.

// Each role's allowed top-level area. A remembered `next` target is honoured
// only when it lives under the matching prefix, which prevents both redirect
// loops (sending a dealer to a /seller page just bounces back) and cross-role
// leakage via a crafted `next`.
const ROLE_AREA: Record<string, string> = {
  admin: '/admin',
  dealer: '/dealer',
  seller: '/seller',
};

export function roleHome(role: string | null | undefined): string {
  switch (role) {
    case 'admin':
      return '/admin/dashboard';
    case 'dealer':
      return '/dealer/dashboard';
    case 'seller':
      return '/seller/dashboard';
    case 'dealer_pending':
      return '/register/pending-approval';
    default:
      return '/signin';
  }
}

// Returns `next` only when it is a same-origin path inside the role's own area;
// otherwise null, so the caller falls back to the role's default home.
export function safeNext(
  next: string | null | undefined,
  role: string | undefined,
): string | null {
  if (!next || !role) return null;
  // Must be a plain same-origin path: rule out protocol-relative (//host) and
  // traversal (..) that could escape the role area after browser normalisation.
  if (!next.startsWith('/') || next.startsWith('//')) return null;
  if (next.includes('..')) return null;

  const area = ROLE_AREA[role];
  if (!area) return null;
  return next === area || next.startsWith(`${area}/`) ? next : null;
}
