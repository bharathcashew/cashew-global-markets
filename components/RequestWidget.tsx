'use client';
import { useEffect, useRef, useState } from 'react';
type Msg = { role: 'user' | 'assistant'; content: string };
const SR: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;
export default function RequestWidget() {
  const [open, setOpen] = useState(false); const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: 'Hi, I can answer questions about this site. To ask the team something, press Send a request.' }]);
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [speak, setSpeak] = useState(false); const [mic, setMic] = useState(false); const [canMic, setCanMic] = useState(false);
  const [form, setForm] = useState(false); const [f, setF] = useState({ name: '', email: '', message: '', website: '' }); const [fs, setFs] = useState<'' | 'sending' | 'done'>(''); const [err, setErr] = useState('');
  const audio = useRef<HTMLAudioElement | null>(null); const end = useRef<HTMLDivElement>(null); const rec = useRef<any>(null);
  useEffect(() => { setCanMic(!!SR); }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs, open, form]);
  const say = async (t: string) => {
    if (!speak) return; audio.current?.pause(); window.speechSynthesis?.cancel();
    try { const r = await fetch('/api/agent/speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: t }) }); if (!r.ok) throw new Error(); const a = new Audio(URL.createObjectURL(await r.blob())); audio.current = a; await a.play(); }
    catch { if ('speechSynthesis' in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(t)); }
  };
  const send = async (raw?: string) => {
    const t = (raw ?? text).trim(); if (!t || busy) return; setText(''); setErr('');
    const next = [...msgs, { role: 'user' as const, content: t }]; setMsgs(next); setBusy(true);
    try {
      const r = await fetch('/api/agent/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: next.slice(1) }) }); const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Something went wrong'); setMsgs(m => [...m, { role: 'assistant', content: j.reply }]); say(j.reply);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const listen = () => {
    if (mic) { rec.current?.stop(); return; }
    const r = new SR(); r.lang = 'en-US'; r.interimResults = false; r.onresult = (e: any) => { const t = e.results[0][0].transcript; if (form) setF(x => ({ ...x, message: (x.message + ' ' + t).trim() })); else send(t); };
    r.onend = () => setMic(false); r.onerror = () => setMic(false); rec.current = r; setMic(true); r.start();
  };
  const openForm = () => { const last = [...msgs].reverse().find(m => m.role === 'user'); setF(x => ({ ...x, message: x.message || last?.content || '' })); setForm(true); setFs(''); setErr(''); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setFs('sending'); setErr('');
    try { const r = await fetch('/api/requests', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(f) }); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Could not send'); setFs('done'); setF({ name: '', email: '', message: '', website: '' }); }
    catch (x: any) { setErr(x.message); setFs(''); }
  };
  const acc = 'var(--cB, #1D4ED8)';
  return (
    <>
      {!open && <button type="button" onClick={() => setOpen(true)} aria-expanded={false} aria-label="Open assistant and request form" style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 60, background: acc, color: '#fff', border: 0, borderRadius: 999, padding: '12px 18px', fontWeight: 600, boxShadow: '0 6px 20px rgba(0,0,0,.25)', cursor: 'pointer' }}>Ask or send a request</button>}
      {open && <div role="dialog" aria-label="Assistant and request form" className="card" style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 60, width: 'min(380px, calc(100vw - 32px))', height: 'min(540px, calc(100vh - 32px))', display: 'flex', flexDirection: 'column', padding: 0, boxShadow: '0 12px 40px rgba(0,0,0,.3)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px', borderBottom: '1px solid var(--line)' }}>
          <b style={{ flex: 1 }}>{form ? 'Send a request' : 'Assistant'}</b>
          {!form && <label style={{ fontSize: 12, display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={speak} onChange={e => { setSpeak(e.target.checked); if (!e.target.checked) { audio.current?.pause(); window.speechSynthesis?.cancel(); } }} />Speak replies</label>}
          <button type="button" className="btn" onClick={() => (form ? setForm(false) : openForm())} style={{ minHeight: 32, padding: '0 10px' }}>{form ? 'Back to chat' : 'Send a request'}</button>
          <button type="button" className="btn" aria-label="Close" onClick={() => setOpen(false)} style={{ minHeight: 32, padding: '0 10px' }}>×</button>
        </div>
        {!form ? <>
          <div aria-live="polite" style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {msgs.map((m, i) => <div key={i} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%', padding: '8px 12px', borderRadius: 12, background: m.role === 'user' ? acc : 'var(--chip)', color: m.role === 'user' ? '#fff' : 'inherit', fontSize: 14, lineHeight: 1.4, whiteSpace: 'pre-wrap' }}>{m.content}</div>)}
            {busy && <div className="mu" style={{ fontSize: 13 }}>Thinking…</div>}
            {err && <div className="dn" role="alert" style={{ fontSize: 13 }}>{err}</div>}
            <div ref={end} />
          </div>
          <form onSubmit={e => { e.preventDefault(); send(); }} style={{ display: 'flex', gap: 6, padding: 12, borderTop: '1px solid var(--line)' }}>
            <input className="in" aria-label="Your message" placeholder="Type a question" value={text} maxLength={800} onChange={e => setText(e.target.value)} style={{ flex: 1, minWidth: 0 }} />
            {canMic && <button type="button" className="btn" onClick={listen} aria-pressed={mic} aria-label={mic ? 'Stop listening' : 'Speak your question'}>{mic ? 'Stop' : 'Mic'}</button>}
            <button className="btn" type="submit" disabled={busy || !text.trim()} style={{ background: acc, color: '#fff', border: 0 }}>Send</button>
          </form>
        </> : fs === 'done' ? <div style={{ padding: 20, flex: 1 }}><p><b>Thanks, your request was sent.</b></p><p className="mu" style={{ marginTop: 8 }}>We will reply by email.</p><button type="button" className="btn" style={{ marginTop: 16 }} onClick={() => { setForm(false); setFs(''); }}>Back to chat</button></div>
        : <form onSubmit={submit} style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input className="in" aria-label="Your name" placeholder="Your name" required maxLength={100} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
          <input className="in" aria-label="Your email" type="email" placeholder="Your email" required maxLength={320} value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
          <textarea className="in" aria-label="Your request" placeholder="What would you like to ask or request?" required minLength={5} maxLength={2000} rows={6} value={f.message} onChange={e => setF({ ...f, message: e.target.value })} style={{ height: 'auto', padding: 12, resize: 'vertical' }} />
          <input aria-hidden="true" tabIndex={-1} autoComplete="off" name="website" value={f.website} onChange={e => setF({ ...f, website: e.target.value })} style={{ position: 'absolute', left: -9999, width: 1, height: 1, opacity: 0 }} />
          {canMic && <button type="button" className="btn" onClick={listen} aria-pressed={mic}>{mic ? 'Stop dictation' : 'Dictate message'}</button>}
          {err && <div className="dn" role="alert" style={{ fontSize: 13 }}>{err}</div>}
          <button className="btn" type="submit" disabled={fs === 'sending'} style={{ background: acc, color: '#fff', border: 0 }}>{fs === 'sending' ? 'Sending…' : 'Send request'}</button>
          <p className="mu" style={{ fontSize: 12 }}>We use your name and email only to reply. See our <a href="/privacy">Privacy policy</a>.</p>
        </form>}
      </div>}
    </>
  );
}
