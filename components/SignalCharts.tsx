'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/* Small SVG charts for the Signals page. No chart library: each chart is plain SVG with a hover layer. */

export type Series = { name: string; values: (number | null)[]; color: string; width?: number; dash?: string };
type Band = { upper: (number | null)[]; lower: (number | null)[]; name: string };
type Ref = { y: number; label: string };
type Bars = { values: (number | null)[]; name: string };

const PAD = { l: 8, r: 64, t: 18, b: 22 };
/** Track the element's pixel width so the SVG draws at 1:1 and text stays 11px at any card size. */
function useWidth(fallback = 720) {
  const ref = useRef<HTMLDivElement>(null); const [w, setW] = useState(fallback);
  useEffect(() => { const el = ref.current; if (!el) return; const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width)))); ro.observe(el); return () => ro.disconnect(); }, []);
  return [ref, w] as const;
}
const fmt = (v: number, d = 2) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

export function Legend({ items }: { items: { name: string; color: string; dash?: string }[] }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12, marginBottom: 6 }} className="mu">
      {items.map(i => <span key={i.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <svg width="18" height="8" aria-hidden="true"><line x1="1" y1="4" x2="17" y2="4" stroke={i.color} strokeWidth="2.5" strokeDasharray={i.dash} strokeLinecap="round" /></svg>{i.name}</span>)}
    </div>
  );
}

/** Line chart with optional band, reference lines and histogram bars, sharing one y axis. */
export function LineChart({ series, dates, height = 240, band, refs = [], bars, domain, digits = 2, label, tableCaption }: {
  series: Series[]; dates: string[]; height?: number; band?: Band; refs?: Ref[]; bars?: Bars; domain?: [number, number]; digits?: number; label: string; tableCaption?: string;
}) {
  const [hi, setHi] = useState<number | null>(null); const [table, setTable] = useState(false);
  const box = useRef<SVGSVGElement>(null); const [wrap, W] = useWidth();
  const n = dates.length, H = height;
  const vals: number[] = [];
  for (const s of series) for (const v of s.values) if (v != null) vals.push(v);
  if (band) for (const v of [...band.upper, ...band.lower]) if (v != null) vals.push(v);
  if (bars) for (const v of bars.values) if (v != null) vals.push(v);
  for (const r of refs) vals.push(r.y);
  let [lo, hiV] = domain ?? [Math.min(...vals), Math.max(...vals)];
  if (!domain) { const pad = (hiV - lo) * 0.06 || 1; lo -= pad; hiV += pad; }
  const x = (i: number) => PAD.l + (i / Math.max(1, n - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hiV - lo || 1)) * (H - PAD.t - PAD.b);
  const path = (a: (number | null)[]) => { let d = '', pen = false; a.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; }); return d; };
  const bandPath = band ? (() => {
    const idx = band.upper.map((v, i) => (v != null && band.lower[i] != null ? i : -1)).filter(i => i >= 0);
    if (!idx.length) return '';
    return 'M' + idx.map(i => `${x(i).toFixed(1)},${y(band.upper[i]!).toFixed(1)}`).join('L') + 'L' + idx.slice().reverse().map(i => `${x(i).toFixed(1)},${y(band.lower[i]!).toFixed(1)}`).join('L') + 'Z';
  })() : '';
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => lo + t * (hiV - lo));
  const move = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W;
    setHi(Math.max(0, Math.min(n - 1, Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (n - 1)))));
  };
  const bw = Math.max(1, (W - PAD.l - PAD.r) / n - 2);
  // End labels for each line, nudged apart so they don't overlap.
  const ends = series.map(s => { const v = s.values[n - 1]; return v == null ? null : { s, v, y: y(v) }; }).filter(Boolean) as { s: Series; v: number; y: number }[];
  ends.sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
  const tipX = hi == null ? 0 : x(hi);
  return (
    <div>
      <div style={{ position: 'relative' }} ref={wrap}>
        <svg ref={box} viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={label} onPointerMove={move} onPointerLeave={() => setHi(null)} style={{ display: 'block', touchAction: 'pan-y' }}>
          {ticks.map((t, i) => <g key={i}><line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth="1" />
            <text x={PAD.l} y={y(t) - 4} fontSize="11" fill="var(--mute)" className="num">{fmt(t, digits)}</text></g>)}
          {refs.map(r => <g key={r.label}><line x1={PAD.l} x2={W - PAD.r} y1={y(r.y)} y2={y(r.y)} stroke="var(--mute)" strokeDasharray="4 4" strokeWidth="1" />
            <text x={W - PAD.r - 4} y={y(r.y) - 4} fontSize="11" fill="var(--mute)" textAnchor="end">{r.label}</text></g>)}
          {bandPath && <path d={bandPath} fill="var(--c)" opacity="0.10" />}
          {bars && bars.values.map((v, i) => v == null ? null : <rect key={i} x={x(i) - bw / 2} width={bw} y={Math.min(y(v), y(0))} height={Math.max(1, Math.abs(y(v) - y(0)))} rx="1.5" fill={v >= 0 ? 'var(--up)' : 'var(--dn)'} opacity="0.55" />)}
          {series.map(s => <path key={s.name} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={s.width ?? 2} strokeDasharray={s.dash} strokeLinejoin="round" strokeLinecap="round" />)}
          {ends.map(e => <text key={e.s.name} x={W - PAD.r + 6} y={e.y + 4} fontSize="11" fontWeight="600" fill="var(--ink)" style={{ paintOrder: 'stroke', stroke: 'var(--card)', strokeWidth: 3 }}>{e.s.name.split(' ')[0]}</text>)}
          {[0, Math.floor(n / 2), n - 1].map(i => dates[i] && <text key={i} x={x(i)} y={H - 6} fontSize="11" fill="var(--mute)" textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>{dates[i]}</text>)}
          {hi != null && <g pointerEvents="none"><line x1={tipX} x2={tipX} y1={PAD.t} y2={H - PAD.b} stroke="var(--mute)" strokeWidth="1" />
            {series.map(s => s.values[hi] == null ? null : <circle key={s.name} cx={tipX} cy={y(s.values[hi]!)} r="4" fill={s.color} stroke="var(--card)" strokeWidth="2" />)}</g>}
        </svg>
        {hi != null && <div className="card" role="status" style={{ position: 'absolute', top: 4, left: `${(tipX / W) * 100}%`, transform: `translateX(${tipX > W / 2 ? 'calc(-100% - 12px)' : '12px'})`, padding: '8px 10px', fontSize: 12, pointerEvents: 'none', minWidth: 140, boxShadow: '0 4px 16px rgba(0,0,0,.12)' }}>
          <div className="mu" style={{ marginBottom: 4 }}>{dates[hi]}</div>
          {series.map(s => s.values[hi] == null ? null : <div key={s.name} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><span><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: s.color, marginRight: 6 }} />{s.name}</span><b className="num">{fmt(s.values[hi]!, digits)}</b></div>)}
          {bars && bars.values[hi] != null && <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><span>{bars.name}</span><b className="num">{fmt(bars.values[hi]!, digits)}</b></div>}
          {band && band.upper[hi] != null && <div className="mu">{band.name}: {fmt(band.lower[hi]!, digits)} to {fmt(band.upper[hi]!, digits)}</div>}
        </div>}
      </div>
      <button type="button" className="btn mu" style={{ border: 0, padding: '4px 0', fontSize: 12 }} aria-expanded={table} onClick={() => setTable(!table)}>{table ? 'Hide table' : 'Show as table'}</button>
      {table && <div className="tbl" style={{ maxHeight: 240, overflow: 'auto' }}><table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
        {tableCaption && <caption className="mu" style={{ textAlign: 'left' }}>{tableCaption}</caption>}
        <thead><tr><th style={{ textAlign: 'left' }}>Date</th>{series.map(s => <th key={s.name} style={{ textAlign: 'right' }}>{s.name}</th>)}{bars && <th style={{ textAlign: 'right' }}>{bars.name}</th>}</tr></thead>
        <tbody>{dates.map((d, i) => ({ d, i })).reverse().slice(0, 60).map(({ d, i }) => <tr key={i}><td>{d}</td>{series.map(s => <td key={s.name} className="num" style={{ textAlign: 'right' }}>{s.values[i] == null ? '' : fmt(s.values[i]!, digits)}</td>)}{bars && <td className="num" style={{ textAlign: 'right' }}>{bars.values[i] == null ? '' : fmt(bars.values[i]!, digits)}</td>}</tr>)}</tbody>
      </table></div>}
    </div>
  );
}

/** Half-circle gauge. Zones are drawn as arcs; the needle and the number show the value. */
export function Gauge({ value, min, max, zones, label, center, caption }: {
  value: number; min: number; max: number; zones: { to: number; color: string; name: string }[]; label: string; center: ReactNode; caption?: ReactNode;
}) {
  const cx = 110, cy = 104, R = 86, sw = 16;
  const ang = (v: number) => Math.PI * (1 - (Math.max(min, Math.min(max, v)) - min) / (max - min));
  const pt = (v: number, r = R) => [cx + r * Math.cos(ang(v)), cy - r * Math.sin(ang(v))];
  let from = min;
  const arcs = zones.map(z => { const a = pt(from), b = pt(z.to); const d = `M${a[0]},${a[1]} A${R},${R} 0 0 1 ${b[0]},${b[1]}`; from = z.to; return { d, ...z }; });
  const [nx, ny] = pt(value, R - 22);
  return (
    <div style={{ textAlign: 'center' }}>
      <svg viewBox="0 0 220 124" width="100%" style={{ maxWidth: 260 }} role="img" aria-label={`${label}: ${value}`}>
        {arcs.map((a, i) => <path key={i} d={a.d} stroke={a.color} strokeWidth={sw} fill="none" strokeLinecap="butt" opacity="0.85"><title>{a.name}</title></path>)}
        {/* 2px surface gaps between zones */}
        {zones.slice(0, -1).map((z, i) => { const [a1, b1] = pt(z.to, R - sw / 2 - 1), [a2, b2] = pt(z.to, R + sw / 2 + 1); return <line key={i} x1={a1} y1={b1} x2={a2} y2={b2} stroke="var(--card)" strokeWidth="2" />; })}
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="6" fill="var(--ink)" />
        <text x={cx - R} y={cy + 16} fontSize="11" fill="var(--mute)" textAnchor="middle">{min}</text>
        <text x={cx + R} y={cy + 16} fontSize="11" fill="var(--mute)" textAnchor="middle">{max}</text>
      </svg>
      <div style={{ marginTop: -4 }}>{center}</div>
      {caption && <div className="mu" style={{ fontSize: 12, marginTop: 4 }}>{caption}</div>}
    </div>
  );
}

/** Stop, entry and target on one price scale. */
export function RiskReward({ entry, stop, target, digits = 2 }: { entry: number; stop: number; target: number; digits?: number }) {
  const H = 200, top = Math.max(entry, stop, target), bot = Math.min(entry, stop, target), pad = (top - bot) * 0.12;
  const y = (v: number) => 12 + (1 - (v - bot + pad) / (top - bot + 2 * pad)) * (H - 24);
  const row = (v: number, name: string, color: string) => (
    <g key={name}><line x1="70" x2="250" y1={y(v)} y2={y(v)} stroke={color} strokeWidth="2" />
      <text x="62" y={y(v) + 4} fontSize="12" fill="var(--ink)" textAnchor="end">{name}</text>
      <text x="258" y={y(v) + 4} fontSize="12" fill="var(--ink)" fontWeight="600" className="num">${fmt(v, digits)}</text></g>
  );
  return (
    <svg viewBox={`0 0 330 ${H}`} width="100%" style={{ maxWidth: 380 }} role="img" aria-label={`Entry ${fmt(entry)}, stop ${fmt(stop)}, target ${fmt(target)}`}>
      <rect x="110" width="100" y={Math.min(y(entry), y(target))} height={Math.abs(y(target) - y(entry))} fill="var(--up)" opacity="0.16" rx="4" />
      <rect x="110" width="100" y={Math.min(y(entry), y(stop))} height={Math.abs(y(stop) - y(entry))} fill="var(--dn)" opacity="0.16" rx="4" />
      <text x="160" y={(y(entry) + y(target)) / 2 + 4} fontSize="12" textAnchor="middle" fill="var(--ink)">Reward</text>
      <text x="160" y={(y(entry) + y(stop)) / 2 + 4} fontSize="12" textAnchor="middle" fill="var(--ink)">Risk</text>
      {row(target, 'Target', 'var(--up)')}{row(entry, 'Entry', 'var(--ink)')}{row(stop, 'Stop', 'var(--dn)')}
    </svg>
  );
}

/** One stacked bar per news source: positive, neutral and negative headline counts. */
export function SourceBars({ rows }: { rows: { source: string; pos: number; neu: number; neg: number }[] }) {
  const max = Math.max(...rows.map(r => r.pos + r.neu + r.neg), 1);
  const seg = [['pos', 'Positive', 'var(--up)'], ['neu', 'Neutral', 'var(--mute)'], ['neg', 'Negative', 'var(--dn)']] as const;
  return (
    <div>
      <Legend items={seg.map(([, n, c]) => ({ name: n, color: c }))} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rows.map(r => <div key={r.source} style={{ display: 'grid', gridTemplateColumns: 'minmax(80px,140px) 1fr 32px', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.source}>{r.source}</span>
          <div style={{ display: 'flex', gap: 2, height: 14 }}>
            {seg.map(([k, n, c]) => r[k] > 0 && <div key={k} title={`${n}: ${r[k]}`} style={{ width: `${(r[k] / max) * 100}%`, background: c, borderRadius: 4, opacity: 0.8 }} />)}
          </div>
          <span className="num mu" style={{ textAlign: 'right' }}>{r.pos + r.neu + r.neg}</span>
        </div>)}
      </div>
    </div>
  );
}
