import { safeFetch } from './safefetch';

/**
 * FRED (St. Louis Fed). With FRED_API_KEY (free at fred.stlouisfed.org) it uses the official JSON API,
 * which is the reliable path from cloud hosts. Without it, it falls back to the public CSV download.
 * Only the last 5 years are requested. Cached for one hour when every series loads.
 */
const BASE = process.env.FRED_BASE || 'https://fred.stlouisfed.org';
const API = process.env.FRED_API_BASE || 'https://api.stlouisfed.org';
const since = () => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - 5); return d.toISOString().slice(0, 10); };
export type Series = { id: string; label: string; unit: string; latest: number; prev: number; date: string; change: number; spark: number[] };
const SERIES: { id: string; label: string; unit: string; yoy?: boolean }[] = [
  { id: 'FEDFUNDS', label: 'Fed funds rate', unit: '%' }, { id: 'DGS3MO', label: '3-month Treasury', unit: '%' }, { id: 'DGS2', label: '2-year Treasury', unit: '%' },
  { id: 'DGS10', label: '10-year Treasury', unit: '%' }, { id: 'DGS30', label: '30-year Treasury', unit: '%' }, { id: 'T10Y2Y', label: '10y minus 2y spread', unit: ' pts' },
  { id: 'UNRATE', label: 'Unemployment rate', unit: '%' }, { id: 'CPIAUCSL', label: 'CPI inflation, year over year', unit: '%', yoy: true },
];
let cache: { at: number; rows: Series[] } | null = null;
async function points(id: string): Promise<{ d: string; v: number }[]> {
  const key = process.env.FRED_API_KEY;
  const why = (st: number) => st === 403 || st === 429 ? `FRED refused the request (${st}). Add a free FRED_API_KEY in Vercel.` : `FRED returned ${st}`;
  if (key) {
    const r = await safeFetch(`${API}/fred/series/observations?series_id=${id}&api_key=${encodeURIComponent(key)}&file_type=json&observation_start=${since()}`, {}, 3_000_000, 20_000);
    if (r.status >= 400) throw new Error(`${id}: ${why(r.status)}`);
    const j = JSON.parse(r.text);
    return (j.observations || []).filter((o: any) => o.value !== '.' && !isNaN(Number(o.value))).map((o: any) => ({ d: o.date, v: Number(o.value) }));
  }
  const r = await safeFetch(`${BASE}/graph/fredgraph.csv?id=${id}&cosd=${since()}`, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; CashewGlobalMarkets/0.1)', accept: 'text/csv,*/*' } }, 3_000_000, 20_000);
  if (r.status >= 400) throw new Error(`${id}: ${why(r.status)}`);
  if (!r.text.includes(',')) throw new Error(`${id}: FRED sent a page instead of data. Add a free FRED_API_KEY in Vercel.`);
  return r.text.trim().split('\n').slice(1).map(l => l.split(',')).filter(c => c[1] && c[1] !== '.' && !isNaN(Number(c[1]))).map(c => ({ d: c[0], v: Number(c[1]) }));
}
async function one(s: (typeof SERIES)[number]): Promise<Series> {
  let pts = await points(s.id).catch((e: any) => { throw new Error(e?.name === 'AbortError' || /abort/i.test(e?.message) ? `${s.id}: FRED timed out` : e.message.startsWith(s.id) ? e.message : `${s.id}: ${e.message}`); });
  if (s.yoy) pts = pts.slice(12).map((p, i) => ({ d: p.d, v: (p.v / pts[i].v - 1) * 100 }));
  if (pts.length < 2) throw new Error(`${s.id}: no data`);
  const last = pts[pts.length - 1], prev = pts[pts.length - 2];
  return { id: s.id, label: s.label, unit: s.unit, latest: +last.v.toFixed(2), prev: +prev.v.toFixed(2), date: last.d, change: +(last.v - prev.v).toFixed(2), spark: pts.slice(-60).map(p => +p.v.toFixed(3)) };
}
export async function macro(): Promise<{ rows: Series[]; errors: string[] }> {
  if (cache && Date.now() - cache.at < 3_600_000) return { rows: cache.rows, errors: [] };
  const errors: string[] = []; const rows: Series[] = [];
  const res = await Promise.all(SERIES.map(s => one(s).catch((e: any) => { errors.push(e.message); return null; })));
  res.forEach(r => r && rows.push(r));
  if (errors.length) console.error('macro: FRED errors', errors);
  if (rows.length && !errors.length) cache = { at: Date.now(), rows };
  return { rows, errors };
}
