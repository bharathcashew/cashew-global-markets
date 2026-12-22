import { cookies } from 'next/headers';
import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Auth seam. Every API route calls requireUser(). Four modes, picked by environment variables:
 *   NEXT_PUBLIC_DISABLE_AUTH=1        test mode, no sign-in, everyone shares one 'demo' user
 *   NEXT_PUBLIC_GOOGLE_CLIENT_ID      Google sign-in (api/auth/google checks the Google token, then sets
 *                                     a signed HttpOnly cookie with AUTH_SECRET). Optional ALLOWED_EMAILS.
 *   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY Clerk
 *   none of these                     development login (disabled in production)
 */
const COOKIE = 'cgm_session';
export const SESSION_COOKIE = COOKIE;
export const MAX_AGE = 30 * 24 * 3600;
const secret = () => process.env.AUTH_SECRET || 'dev-only-secret';
const sign = (v: string) => createHmac('sha256', secret()).update(v).digest('hex');

// TEST MODE: NEXT_PUBLIC_DISABLE_AUTH=1 turns sign-in off. Never use with real customers.
export const OPEN = process.env.NEXT_PUBLIC_DISABLE_AUTH === '1';
export const GOOGLE = !!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && !OPEN;
export const CLERK = !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && !OPEN && !GOOGLE;

/** Google mode needs a real secret, so a default can't be used to forge cookies. */
export const googleReady = () => GOOGLE && (process.env.AUTH_SECRET || '').length >= 32;

/** ALLOWED_EMAILS: comma separated Google accounts. Unset means any verified Google account can sign in. */
export function emailAllowed(email: string) {
  const list = (process.env.ALLOWED_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return list.length === 0 || list.includes(email.toLowerCase());
}

/** Cookie value: "<userId>|<expiry seconds>.<hmac>". Older cookies without an expiry still verify. */
export function makeSession(userId: string, maxAge = MAX_AGE) {
  const v = `${userId}|${Math.floor(Date.now() / 1000) + maxAge}`;
  return `${v}.${sign(v)}`;
}
export function sessionCookie(value: string, maxAge = MAX_AGE) {
  return `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
}

function verify(raw: string): string | null {
  const i = raw.lastIndexOf('.');
  if (i < 1) return null;
  const v = raw.slice(0, i), sig = raw.slice(i + 1);
  const exp = Buffer.from(sign(v)), got = Buffer.from(sig);
  if (exp.length !== got.length || !timingSafeEqual(exp, got)) return null;
  const bar = v.lastIndexOf('|');
  if (bar < 0) return v;
  if (Number(v.slice(bar + 1)) < Date.now() / 1000) return null;
  return v.slice(0, bar);
}

export async function getUserId(): Promise<string | null> {
  if (OPEN) return 'demo';
  if (CLERK) { const { auth } = await import('@clerk/nextjs/server'); return (await auth()).userId ?? null; }
  if (GOOGLE && !googleReady()) return null;
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const id = verify(decodeURIComponent(raw));
  if (!id) return null;
  if (GOOGLE) {
    // In Google mode only Google sessions count, and removing someone from ALLOWED_EMAILS takes effect at once.
    if (!id.startsWith('google:') || !emailAllowed(id.slice(7))) return null;
  }
  return id;
}
export async function requireUser(): Promise<string> {
  const u = await getUserId();
  if (!u) throw new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: { 'content-type': 'application/json' } });
  return u;
}
export function guard(fn: (userId: string, req: Request, ctx: any) => Promise<Response>) {
  return async (req: Request, ctx: any) => {
    try { return await fn(await requireUser(), req, ctx); }
    catch (e) {
      if (e instanceof Response) return e;
      return Response.json({ error: e instanceof Error ? e.message : 'error' }, { status: 400 });
    }
  };
}
