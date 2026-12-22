'use client';
import { useState } from 'react';
import Shell from '@/components/Shell';
import { Card, Kpi, Kpis, SampleChip, Status, post, useApi } from '@/components/ui';
import { Gauge, Legend, LineChart, RiskReward, SourceBars } from '@/components/SignalCharts';
import type { Signal } from '@/lib/signals';

type D = Signal & { symbol: string; source: string; asOf: string };
type Senti = { empty?: string; company?: string; summary?: string; overall?: number; items?: { title: string; link: string; source: string; score: number }[]; sources?: { source: string; pos: number; neu: number; neg: number }[]; scanned?: number };

/** Trading-day labels counted back from today, skipping weekends (holidays not removed). */
function tradingDates(n: number, asOf: string) {
  const out: string[] = []; const d = new Date(asOf + 'T12:00:00Z');
  while (out.length < n) { const w = d.getUTCDay(); if (w !== 0 && w !== 6) out.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })); d.setUTCDate(d.getUTCDate() - 1); }
  return out.reverse();
}
const QUICK = ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'TSLA', 'SPY'];
const DIR = { BUY: { c: 'var(--up)', t: 'Buy' }, SELL: { c: 'var(--dn)', t: 'Sell' }, HOLD: { c: 'var(--warn)', t: 'Hold' } } as const;

export default function Signals() {
  const [input, setInput] = useState('AAPL'); const [sym, setSym] = useState('AAPL');
  const { data: d, error, loading } = useApi<D>(`/api/signals?symbol=${encodeURIComponent(sym)}`);
  const [senti, setSenti] = useState<Senti | null>(null); const [sBusy, setSBusy] = useState(false); const [sErr, setSErr] = useState('');
  const go = (s: string) => { const v = s.trim().toUpperCase(); if (!v) return; setInput(v); setSym(v); setSenti(null); setSErr(''); };
  const runSenti = async () => { setSBusy(true); setSErr(''); try { setSenti(await post('/api/signals/sentiment', { symbol: sym })); } catch (e: any) { setSErr(e.message); } finally { setSBusy(false); } };
  const dates = d ? tradingDates(d.closes.length, d.asOf) : [];
  const L = d?.latest;
  return (
    <Shell title="Signals" sub="Technical indicators, a rule-based signal, and news sentiment for one ticker" chip={<SampleChip src={d?.source} />}>
      <form onSubmit={e => { e.preventDefault(); go(input); }} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <label htmlFor="sym" className="mu" style={{ fontSize: 13 }}>Ticker</label>
        <input id="sym" className="in" style={{ height: 40, width: 120, textTransform: 'uppercase' }} value={input} onChange={e => setInput(e.target.value)} maxLength={10} autoComplete="off" />
        <button type="submit" className="btn p">Analyze</button>
        {QUICK.map(q => <button key={q} type="button" className={`tab${q === sym ? ' on' : ''}`} onClick={() => go(q)}>{q}</button>)}
      </form>
      <Status loading={loading && !d} error={error} />
      {d && L && <>
        <Kpis>
          <Kpi l={`${d.symbol} price`}>${d.price.toFixed(2)} <span className={d.changePct >= 0 ? 'up' : 'dn'} style={{ fontSize: 14 }}>{d.changePct >= 0 ? '+' : ''}{d.changePct.toFixed(2)}%</span></Kpi>
          <Kpi l="RSI (14)">{L.rsi?.toFixed(1) ?? '–'}</Kpi>
          <Kpi l="20-day volatility">{L.vol20.toFixed(1)}%</Kpi>
          <Kpi l="Avg daily move">${L.atr.toFixed(2)}</Kpi>
          <Kpi l="52-week range">${L.low52.toFixed(0)} to ${L.high52.toFixed(0)}</Kpi>
        </Kpis>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 16 }}>
          <Card title="Signal">
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 34, fontWeight: 700, color: DIR[d.direction].c, letterSpacing: 1 }}>{DIR[d.direction].t.toUpperCase()}</div>
              <div className="mu" style={{ fontSize: 13 }}>Score {d.score > 0 ? '+' : ''}{d.score} of ±{d.maxScore}</div>
            </div>
            <Gauge value={d.confidence} min={0} max={100} label="Signal strength"
              zones={[{ to: 40, color: 'var(--n0)', name: 'Weak' }, { to: 70, color: 'var(--m2)', name: 'Moderate' }, { to: 100, color: 'var(--m1)', name: 'Strong' }]}
              center={<b className="num" style={{ fontSize: 22 }}>{d.confidence}%</b>} caption="Strength: how many of the rules agree" />
          </Card>
          <Card title="Rules behind the signal">
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {d.checks.map(c => <li key={c.label} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14 }}>
                <span aria-hidden="true" className="num" style={{ minWidth: 26, textAlign: 'center', borderRadius: 6, fontWeight: 600, background: 'var(--chip)', color: c.points > 0 ? 'var(--up)' : c.points < 0 ? 'var(--dn)' : 'var(--mute)' }}>{c.points > 0 ? '+1' : c.points < 0 ? '−1' : '0'}</span>
                <span>{c.label}<span className="sr-only">{c.points > 0 ? ', bullish' : c.points < 0 ? ', bearish' : ', neutral'}</span></span></li>)}
            </ul>
            <p className="mu" style={{ fontSize: 12, marginTop: 12 }}>A score of +2 or more reads Buy, −2 or less reads Sell, anything between reads Hold.</p>
          </Card>
          <Card title={`Risk / reward (${d.plan.side === 'long' ? 'long' : 'short'})`}>
            <RiskReward entry={d.plan.entry} stop={d.plan.stop} target={d.plan.target} />
            <p className="mu" style={{ fontSize: 12 }}>Stop is 2 average daily moves away ({d.plan.riskPct.toFixed(1)}%), target is 3 ({d.plan.rewardPct.toFixed(1)}%), a {d.plan.ratio} to 1 ratio.{d.direction === 'HOLD' ? ' Shown for a long trade because the signal is Hold.' : ''}</p>
          </Card>
        </div>

        <Card title="Price and moving averages">
          <Legend items={[{ name: 'Price', color: 'var(--ink)' }, { name: '20-day', color: 'var(--m1)' }, { name: '50-day', color: 'var(--m2)' }, { name: '200-day', color: 'var(--m3)' }, { name: 'Bollinger band (20, 2)', color: 'color-mix(in srgb, var(--c) 35%, transparent)' }]} />
          <LineChart label={`${d.symbol} price with 20, 50 and 200 day moving averages`} dates={dates} height={260}
            band={{ upper: d.bbUpper, lower: d.bbLower, name: 'Band' }}
            series={[{ name: 'Price', values: d.closes, color: 'var(--ink)', width: 2 }, { name: '20-day', values: d.sma20, color: 'var(--m1)' }, { name: '50-day', values: d.sma50, color: 'var(--m2)' }, { name: '200-day', values: d.sma200, color: 'var(--m3)' }]} />
        </Card>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 16 }}>
          <Card title="RSI (14)">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ maxWidth: 200, alignSelf: 'center' }}><Gauge value={L.rsi ?? 50} min={0} max={100} label="RSI"
                zones={[{ to: 30, color: 'var(--up)', name: 'Oversold (below 30)' }, { to: 70, color: 'var(--n0)', name: 'Neutral' }, { to: 100, color: 'var(--dn)', name: 'Overbought (above 70)' }]}
                center={<b className="num" style={{ fontSize: 20 }}>{L.rsi?.toFixed(1) ?? '–'}</b>} caption={L.rsi == null ? '' : L.rsi < 30 ? 'Oversold' : L.rsi > 70 ? 'Overbought' : 'Neutral'} /></div>
              <LineChart label="RSI over time" dates={dates} height={150} domain={[0, 100]} digits={0} refs={[{ y: 70, label: '70 overbought' }, { y: 30, label: '30 oversold' }]}
                series={[{ name: 'RSI', values: d.rsi, color: 'var(--m2)' }]} />
            </div>
          </Card>
          <Card title="MACD (12, 26, 9)">
            <Legend items={[{ name: 'MACD', color: 'var(--m1)' }, { name: 'Signal line', color: 'var(--m3)' }, { name: 'Histogram (green up, red down)', color: 'var(--mute)' }]} />
            <LineChart label="MACD, signal line and histogram" dates={dates} height={190} refs={[{ y: 0, label: '' }]}
              bars={{ values: d.macdHist, name: 'Histogram' }}
              series={[{ name: 'MACD', values: d.macd, color: 'var(--m1)' }, { name: 'Signal line', values: d.macdSignal, color: 'var(--m3)' }]} />
          </Card>
        </div>

        <Card title="News sentiment" extra={<button type="button" className="btn p" onClick={runSenti} disabled={sBusy}>{sBusy ? 'Reading headlines…' : senti ? 'Refresh' : `Score ${d.symbol} news`}</button>}>
          {!senti && !sErr && <p className="mu" style={{ fontSize: 13 }}>Reads the latest headlines from your news feeds (Connections page), keeps the ones about {d.symbol}, and scores each with AI. Uses your AI quota.</p>}
          {sErr && <p className="dn" role="alert">{sErr}</p>}
          {senti?.empty && <p className="mu">{senti.empty}</p>}
          {senti?.items && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 20, alignItems: 'start' }}>
            <Gauge value={senti.overall!} min={-100} max={100} label="News sentiment"
              zones={[{ to: -15, color: 'var(--dn)', name: 'Negative' }, { to: 15, color: 'var(--n0)', name: 'Neutral' }, { to: 100, color: 'var(--up)', name: 'Positive' }]}
              center={<b className="num" style={{ fontSize: 22 }}>{senti.overall! > 0 ? '+' : ''}{senti.overall}</b>}
              caption={`${senti.overall! > 15 ? 'Positive' : senti.overall! < -15 ? 'Negative' : 'Neutral'} · ${senti.items.length} of ${senti.scanned} headlines are about ${senti.company || d.symbol}`} />
            <div><h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>By news source</h3><SourceBars rows={senti.sources!} />
              {senti.summary && <p style={{ fontSize: 13, marginTop: 12 }}>{senti.summary}</p>}</div>
            <div style={{ gridColumn: '1 / -1' }}>
              <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>Headlines</h3>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {senti.items.map((h, i) => <li key={i} style={{ display: 'flex', gap: 10, fontSize: 13 }}>
                  <span className={`num ${h.score > 15 ? 'up' : h.score < -15 ? 'dn' : 'mu'}`} style={{ minWidth: 40, textAlign: 'right', fontWeight: 600 }}>{h.score > 0 ? '+' : ''}{h.score}</span>
                  <span><a href={h.link} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>{h.title}</a> <span className="mu">· {h.source}</span></span></li>)}
              </ul>
            </div>
          </div>}
        </Card>
        <p className="mu" style={{ fontSize: 13 }}>Indicators are computed from daily closing prices with standard formulas. The signal is a simple rule count, not a forecast or a recommendation. Not investment advice.</p>
      </>}
    </Shell>
  );
}
