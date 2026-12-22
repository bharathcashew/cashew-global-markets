import { jsonErr, limit, wrap } from '@/lib/visitor';
/** Text to speech through ElevenLabs. The key stays on the server. Returns 501 when not configured so the page falls back to the browser voice. */
export const POST = (req: Request) => wrap(async () => {
  const key = process.env.ELEVENLABS_API_KEY; if (!key) return jsonErr('Voice not configured', 501);
  limit(req, 'speak', 40);
  const { text } = await req.json().catch(() => ({}));
  if (typeof text !== 'string' || !text.trim()) return jsonErr('Text required');
  const voice = (process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM').replace(/[^A-Za-z0-9]/g, '');
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_64`, {
    method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({ text: text.slice(0, 500), model_id: process.env.ELEVENLABS_MODEL || 'eleven_flash_v2_5' }), signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok || !r.body) return jsonErr('Voice unavailable', 502);
  return new Response(r.body, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'no-store' } });
});
