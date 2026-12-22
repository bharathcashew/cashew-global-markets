import { timingSafeEqual } from 'crypto';
import { store } from '@/lib/store';
import { jsonErr, limit, wrap } from '@/lib/visitor';
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
export const POST = (req: Request) => wrap(async () => {
  limit(req, 'request', 5);
  const b = await req.json().catch(() => null);
  if (!b) return jsonErr('Invalid request');
  if (b.website) return Response.json({ ok: true }); // honeypot: bots fill hidden fields
  const name = String(b.name || '').trim().slice(0, 100), email = String(b.email || '').trim().slice(0, 320), message = String(b.message || '').trim().slice(0, 2000);
  if (!name) return jsonErr('Please enter your name');
  if (!EMAIL.test(email)) return jsonErr('Please enter a valid email');
  if (message.length < 5) return jsonErr('Please write a short message');
  await store.addRequest({ name, email, message });
  const hook = process.env.REQUEST_WEBHOOK_URL; // optional: Slack-style incoming webhook
  if (hook) fetch(hook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: `New request from ${name} <${email}>:\n${message}` }), signal: AbortSignal.timeout(8000) }).catch(() => {});
  return Response.json({ ok: true });
});
/** Owner read access: send header x-admin-key with ADMIN_KEY. */
export const GET = (req: Request) => wrap(async () => {
  const k = process.env.ADMIN_KEY || ''; const got = req.headers.get('x-admin-key') || '';
  const a = Buffer.from(k), g = Buffer.from(got);
  if (k.length < 16 || a.length !== g.length || !timingSafeEqual(a, g)) return jsonErr('Not found', 404);
  return Response.json({ requests: await store.listRequests(200) });
});
