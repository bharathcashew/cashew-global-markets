import { rateLimit } from './ai';
/** Public endpoints: limit by client IP. On Vercel the first x-forwarded-for entry is the client. */
export function ip(req: Request): string { return (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim() || 'unknown'; }
export function limit(req: Request, bucket: string, max: number, windowMs = 3600_000) { rateLimit(`${bucket}:${ip(req)}`, max, windowMs); }
export const jsonErr = (msg: string, status = 400) => Response.json({ error: msg }, { status });
export async function wrap(fn: () => Promise<Response>): Promise<Response> {
  try { return await fn(); } catch (e: any) { if (e instanceof Response) return e; return jsonErr(e?.message || 'Something went wrong', 500); }
}
