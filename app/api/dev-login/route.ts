import { GOOGLE, makeSession, sessionCookie } from '@/lib/auth';
/** Development login only. Disabled in production and when Google sign-in is on. */
export async function POST(req: Request) {
  if (GOOGLE) return Response.json({ error: 'Use Google sign-in.' }, { status: 403 });
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEV_LOGIN !== '1') return Response.json({ error: 'Dev login is disabled. Configure an auth provider.' }, { status: 403 });
  const { email } = await req.json().catch(() => ({}));
  const id = 'dev:' + String(email || 'demo@example.com').toLowerCase().slice(0, 80);
  return Response.json({ ok: true }, { headers: { 'set-cookie': sessionCookie(makeSession(id)) } });
}
export async function DELETE() {
  return Response.json({ ok: true }, { headers: { 'set-cookie': sessionCookie('', 0) } });
}
