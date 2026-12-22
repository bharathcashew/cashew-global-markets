/**
 * Technical signals from daily closes. Every number is computed here from the price history,
 * with standard textbook formulas, so the result can be checked by hand. The BUY / SELL / HOLD
 * call is a transparent rule score, not a forecast.
 */
export const SYMBOL = /^[A-Z][A-Z0-9.\-]{0,9}$/;
export type Check = { label: string; points: number; ok: boolean | null };
export type Signal = {
  price: number; changePct: number;
  closes: number[]; sma20: (number | null)[]; sma50: (number | null)[]; sma200: (number | null)[];
  bbUpper: (number | null)[]; bbLower: (number | null)[];
  rsi: (number | null)[]; macd: (number | null)[]; macdSignal: (number | null)[]; macdHist: (number | null)[];
  latest: { sma20: number | null; sma50: number | null; sma200: number | null; rsi: number | null; macd: number | null; macdSignal: number | null; atr: number; vol20: number; high52: number; low52: number };
  direction: 'BUY' | 'SELL' | 'HOLD'; score: number; maxScore: number; confidence: number; checks: Check[];
  plan: { entry: number; stop: number; target: number; riskPct: number; rewardPct: number; ratio: number; side: 'long' | 'short' };
};

export function sma(a: number[], n: number): (number | null)[] {
  let s = 0; return a.map((x, i) => { s += x; if (i >= n) s -= a[i - n]; return i >= n - 1 ? s / n : null; });
}
export function ema(a: number[], n: number): (number | null)[] {
  const k = 2 / (n + 1); let e: number | null = null; const seed = sma(a, n);
  return a.map((x, i) => { if (i < n - 1) return null; e = e == null ? seed[i]! : x * k + e * (1 - k); return e; });
}
/** Wilder's RSI. */
export function rsi(a: number[], n = 14): (number | null)[] {
  const out: (number | null)[] = a.map(() => null); if (a.length <= n) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = a[i] - a[i - 1]; if (d > 0) g += d; else l -= d; }
  g /= n; l /= n; out[n] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  for (let i = n + 1; i < a.length; i++) {
    const d = a[i] - a[i - 1]; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n;
    out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  }
  return out;
}
function bollinger(a: number[], n = 20, k = 2) {
  const m = sma(a, n);
  const sd = a.map((_, i) => { if (m[i] == null) return null; let s = 0; for (let j = i - n + 1; j <= i; j++) s += (a[j] - m[i]!) ** 2; return Math.sqrt(s / n); });
  return { upper: m.map((x, i) => x == null ? null : x + k * sd[i]!), lower: m.map((x, i) => x == null ? null : x - k * sd[i]!) };
}

export function computeSignal(closes: number[]): Signal {
  const n = closes.length, price = closes[n - 1], prev = closes[n - 2] ?? price;
  const s20 = sma(closes, 20), s50 = sma(closes, 50), s200 = sma(closes, 200);
  const e12 = ema(closes, 12), e26 = ema(closes, 26);
  const macd = closes.map((_, i) => e12[i] != null && e26[i] != null ? e12[i]! - e26[i]! : null);
  const first = macd.findIndex(x => x != null);
  const sigPart = first < 0 ? [] : ema(macd.slice(first) as number[], 9);
  const macdSignal = closes.map((_, i) => (first < 0 || i < first ? null : sigPart[i - first]));
  const macdHist = macd.map((m, i) => m != null && macdSignal[i] != null ? m - macdSignal[i]! : null);
  const r = rsi(closes); const bb = bollinger(closes);
  // Closes only, so "ATR" here is the 14-day average absolute daily move.
  const moves = closes.slice(1).map((x, i) => Math.abs(x - closes[i]));
  const atr = moves.slice(-14).reduce((s, x) => s + x, 0) / Math.max(1, Math.min(14, moves.length));
  const tail = closes.slice(-21); const rets = tail.slice(1).map((x, i) => x / tail[i] - 1);
  const mr = rets.reduce((s, x) => s + x, 0) / (rets.length || 1);
  const vol20 = Math.sqrt(rets.reduce((s, x) => s + (x - mr) ** 2, 0) / Math.max(1, rets.length - 1)) * Math.sqrt(252) * 100;
  const last = <T,>(a: T[]) => a[a.length - 1];
  const L = { sma20: last(s20), sma50: last(s50), sma200: last(s200), rsi: last(r), macd: last(macd), macdSignal: last(macdSignal) };
  const yr = closes.slice(-252);

  const cmp = (a: number | null, b: number | null) => (a == null || b == null ? null : a > b);
  const checks: Check[] = [];
  const add = (label: string, ok: boolean | null, w = 1) => checks.push({ label, ok, points: ok == null ? 0 : ok ? w : -w });
  add(`Price ${cmp(price, L.sma20) === false ? 'below' : 'above'} its 20-day average`, cmp(price, L.sma20));
  add(`Price ${cmp(price, L.sma50) === false ? 'below' : 'above'} its 50-day average`, cmp(price, L.sma50));
  add(`50-day average ${cmp(L.sma50, L.sma200) === false ? 'below' : 'above'} the 200-day (${cmp(L.sma50, L.sma200) === false ? 'death' : 'golden'} cross zone)`, cmp(L.sma50, L.sma200));
  add(`MACD ${cmp(L.macd, L.macdSignal) === false ? 'below' : 'above'} its signal line`, cmp(L.macd, L.macdSignal));
  const rv = L.rsi;
  if (rv == null) add('RSI not available', null);
  else if (rv < 30) add(`RSI ${rv.toFixed(0)}: oversold, often a bounce setup`, true);
  else if (rv > 70) add(`RSI ${rv.toFixed(0)}: overbought, often a pullback setup`, false);
  else checks.push({ label: `RSI ${rv.toFixed(0)}: neutral (30 to 70)`, ok: null, points: 0 });
  const score = checks.reduce((s, c) => s + c.points, 0), maxScore = checks.length;
  const direction = score >= 2 ? 'BUY' : score <= -2 ? 'SELL' : 'HOLD';
  const confidence = Math.round((Math.abs(score) / maxScore) * 100);

  // Plan: stop 2 average moves away, target 3 away (1.5 : 1). A HOLD shows the long-side levels for reference.
  const side = direction === 'SELL' ? 'short' : 'long', m = side === 'long' ? 1 : -1;
  const stop = price - m * 2 * atr, target = price + m * 3 * atr;
  const plan = { entry: price, stop, target, riskPct: (2 * atr / price) * 100, rewardPct: (3 * atr / price) * 100, ratio: 1.5, side } as const;

  return {
    price, changePct: (price / prev - 1) * 100, closes, sma20: s20, sma50: s50, sma200: s200, bbUpper: bb.upper, bbLower: bb.lower,
    rsi: r, macd, macdSignal, macdHist,
    latest: { ...L, atr, vol20, high52: Math.max(...yr), low52: Math.min(...yr) },
    direction, score, maxScore, confidence, checks, plan,
  };
}
