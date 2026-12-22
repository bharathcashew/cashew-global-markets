import { guard } from '@/lib/auth';
import { store } from '@/lib/store';
import { fetchFeed, type Headline } from '@/lib/rss';
import { ask, rateLimit } from '@/lib/ai';
import { SYMBOL } from '@/lib/signals';
/**
 * News sentiment for one ticker, from the RSS feeds the user added under Connections.
 * Claude picks the headlines about the company and scores each from -100 (very negative) to +100.
 */
export const POST = guard(async (u, req) => {
  const { symbol: raw } = await req.json().catch(() => ({} as any));
  const symbol = String(raw || '').trim().toUpperCase();
  if (!SYMBOL.test(symbol)) return Response.json({ error: 'Enter a ticker such as AAPL.' }, { status: 400 });
  const feeds = await store.listConns(u, 'rss');
  if (!feeds.length) return Response.json({ empty: 'Add news feeds on the Connections page to see news sentiment.' });
  let all: Headline[] = [];
  await Promise.all(feeds.map(async f => { try { all = all.concat(await fetchFeed(f.url!, f.name)); } catch { /* skip a broken feed */ } }));
  all.sort((a, b) => (Date.parse(b.date || '') || 0) - (Date.parse(a.date || '') || 0));
  const list = all.slice(0, 80);
  if (!list.length) return Response.json({ empty: 'Your news feeds returned no headlines right now.' });
  rateLimit(u, 20);
  const prompt = `You score news sentiment for the stock with ticker ${symbol}.
From the numbered headlines below, pick only the ones clearly about that company (by ticker, company name, products or executives). Ignore general market news.
For each one give a sentiment score from -100 (very negative for the stock) to 100 (very positive). Reply with JSON only, no prose:
{"company":"<company name>","items":[{"i":<number>,"score":<int>}],"summary":"<one sentence, or empty if no items>"}

${list.map((h, i) => `${i}. ${h.title.replace(/\s+/g, ' ').slice(0, 200)}`).join('\n')}`;
  const text = await ask(prompt, 700);
  let j: any;
  try { j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { return Response.json({ error: 'Could not read the sentiment result. Try again.' }, { status: 502 }); }
  const items = (Array.isArray(j.items) ? j.items : [])
    .filter((x: any) => Number.isInteger(x?.i) && list[x.i] && Number.isFinite(Number(x.score)))
    .map((x: any) => ({ ...list[x.i], score: Math.max(-100, Math.min(100, Math.round(Number(x.score)))) }));
  if (!items.length) return Response.json({ empty: `None of the ${list.length} latest headlines in your feeds are about ${symbol}.`, scanned: list.length });
  const overall = Math.round(items.reduce((s: number, x: any) => s + x.score, 0) / items.length);
  const by = new Map<string, { source: string; pos: number; neu: number; neg: number }>();
  for (const it of items) {
    const r = by.get(it.source) || { source: it.source, pos: 0, neu: 0, neg: 0 };
    if (it.score > 15) r.pos++; else if (it.score < -15) r.neg++; else r.neu++;
    by.set(it.source, r);
  }
  return Response.json({ company: String(j.company || '').slice(0, 80), summary: String(j.summary || '').slice(0, 300), overall, items, sources: [...by.values()], scanned: list.length });
});
