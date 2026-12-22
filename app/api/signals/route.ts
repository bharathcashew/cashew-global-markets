import { guard } from '@/lib/auth';
import { getProvider } from '@/lib/provider';
import { computeSignal, SYMBOL } from '@/lib/signals';
const SHOW = 130; // trading days drawn on the charts
export const GET = guard(async (_u, req) => {
  const symbol = (new URL(req.url).searchParams.get('symbol') || '').trim().toUpperCase();
  if (!SYMBOL.test(symbol)) return Response.json({ error: 'Enter a ticker such as AAPL.' }, { status: 400 });
  const p = getProvider();
  const closes = (await p.history([symbol], 400))[symbol];
  if (!closes || closes.length < 60) return Response.json({ error: `Not enough price history for ${symbol}.` }, { status: 404 });
  const s = computeSignal(closes);
  const cut = <T,>(a: T[]) => a.slice(-SHOW);
  return Response.json({
    symbol, source: p.name, licensed: p.licensed, asOf: new Date().toISOString().slice(0, 10),
    ...s, closes: cut(s.closes), sma20: cut(s.sma20), sma50: cut(s.sma50), sma200: cut(s.sma200), bbUpper: cut(s.bbUpper), bbLower: cut(s.bbLower),
    rsi: cut(s.rsi), macd: cut(s.macd), macdSignal: cut(s.macdSignal), macdHist: cut(s.macdHist),
  });
});
