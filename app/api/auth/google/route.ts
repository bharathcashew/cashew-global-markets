import { emailAllowed, getUserId, GOOGLE, googleReady, makeSession, sessionCookie } from '@/lib/auth';
/*
  Google sign-in, the same approach as the Cashew RE tracker.
  GET    -> 200 { user }      signed in
            401 { clientId }  not signed in (the sign-in page shows the Google button)
            501               Google sign-in is not set up on this deployment
  POST   { credential }       checks the Google ID token, then sets the session cookie
  DELETE                      signs out
*/
const ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', ...extra } });
const notReady = () => json({ error: 'Google sign-in is not set up. Set NEXT_PUBLIC_GOOGLE_CLIENT_ID and an AUTH_SECRET of 32 or more characters.' }, 501);

export async function GET() {
  if (!GOOGLE || !googleReady()) return notReady();
  const id = await getUserId();
  if (id) return json({ user: { email: id.slice(7) } });
  return json({ error: 'Sign in required.', clientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID }, 401);
}

export async function POST(req: Request) {
  if (!GOOGLE || !googleReady()) return notReady();
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!;
  const { credential } = await req.json().catch(() => ({} as any));
  if (typeof credential !== 'string' || credential.length < 20 || credential.length > 4096) return json({ error: 'Missing Google credential.' }, 400);

  let info: any;
  try {
    const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential), { cache: 'no-store' });
    info = await r.json();
    if (!r.ok) throw new Error('rejected');
  } catch {
    return json({ error: 'Google did not accept that sign-in. Try again.' }, 401);
  }
  const good = info && info.aud === clientId && ISSUERS.includes(info.iss) && Number(info.exp) > Date.now() / 1000 &&
    String(info.email_verified) === 'true' && typeof info.email === 'string';
  if (!good) return json({ error: 'Google did not accept that sign-in. Try again.' }, 401);
  const email = info.email.toLowerCase();
  if (!emailAllowed(email)) return json({ error: 'This Google account is not on the list for this site.' }, 403);
  return json({ user: { email, name: String(info.name || '').slice(0, 80) } }, 200, { 'set-cookie': sessionCookie(makeSession('google:' + email)) });
}

export async function DELETE() {
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0) });
}
