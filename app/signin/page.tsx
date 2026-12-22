'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { SignIn as ClerkSignIn } from '@clerk/nextjs';
import RequestWidget from '@/components/RequestWidget';
const GOOGLE = !!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const CLERK = !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && !GOOGLE;
export default function SignInPage() {
  if (GOOGLE) return <><GoogleSignIn /><RequestWidget /></>;
  if (CLERK) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}><ClerkSignIn routing="hash" fallbackRedirectUrl="/markets" /><RequestWidget /></div>;
  return <><DevSignIn /><RequestWidget /></>;
}
function DevSignIn() {
  const r = useRouter(); const [email, setEmail] = useState(''); const [create, setCreate] = useState(false); const [msg, setMsg] = useState('');
  const dev = async () => { const res = await fetch('/api/dev-login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) }); if (res.ok) r.push('/markets'); else setMsg((await res.json()).error); };
  const provider = (n: string) => setMsg(`${n} sign-in needs an auth provider configured. See README.`);
  return (
     <div className="authbg" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, ['--cB' as any]: '#1D4ED8', ['--c' as any]: '#2563EB', ['--cT' as any]: '#1D4ED8', ['--cD' as any]: '#7FB0FF' }}>
      <div className="card" style={{ width: '100%', maxWidth: 420, padding: 32, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="brand" style={{ padding: 0 }}><span>Cashew Global Markets</span></div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button type="button" className={`tab${create ? '' : ' on'}`} onClick={() => setCreate(false)}>Sign in</button>
          <button type="button" className={`tab${create ? ' on' : ''}`} onClick={() => setCreate(true)}>Create account</button>
        </div>
        <button type="button" className="btn" style={{ minHeight: 48 }} onClick={() => provider('Google')}>Continue with Google</button>
        <button type="button" className="btn" style={{ minHeight: 48 }} onClick={() => provider('Apple')}>Continue with Apple</button>
        <label className="mu" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>Email<input className="in" style={{ height: 48 }} type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>
        <button type="button" className="btn p" style={{ minHeight: 48 }} onClick={dev}>{create ? 'Create account' : 'Sign in'} (development login)</button>
        {msg && <p role="alert" className="mu" style={{ fontSize: 13 }}>{msg}</p>}
        <p className="mu" style={{ fontSize: 12, lineHeight: 1.5 }}>Market data is for information only and is not investment advice. By continuing you agree to the <Link href="/terms" style={{ color: 'var(--ac)' }}>Terms</Link> and <Link href="/privacy" style={{ color: 'var(--ac)' }}>Privacy Policy</Link>.</p>
      </div>
    </div>
  );
}

declare global { interface Window { google?: any } }
function loadGsi(): Promise<void> {
  return new Promise((ok, fail) => {
    if (window.google?.accounts?.id) return ok();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => ok(); s.onerror = () => fail(new Error('Could not load Google sign-in'));
    document.head.appendChild(s);
  });
}
/** Google Identity Services button. The server checks the token and sets the session cookie. */
function GoogleSignIn() {
  const r = useRouter(); const holder = useRef<HTMLDivElement>(null); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      const st = await fetch('/api/auth/google', { cache: 'no-store' }).catch(() => null);
      if (!live) return;
      if (st?.ok) { r.replace('/markets'); return; }
      if (st?.status === 501) { setMsg((await st.json()).error); return; }
      try { await loadGsi(); } catch (e: any) { setMsg(e.message + '. Check your connection and reload.'); return; }
      if (!live || !holder.current) return;
      window.google.accounts.id.initialize({
        client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
        callback: async (resp: { credential: string }) => {
          setBusy(true); setMsg('');
          const res = await fetch('/api/auth/google', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ credential: resp.credential }) }).catch(() => null);
          if (res?.ok) { r.replace('/markets'); return; }
          setBusy(false); setMsg(res ? (await res.json()).error : 'Network error. Try again.');
        },
      });
      const dark = document.documentElement.dataset.theme === 'dark';
      window.google.accounts.id.renderButton(holder.current, { theme: dark ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text: 'signin_with', width: 300 });
    })();
    return () => { live = false; };
  }, [r]);
  return (
    <div className="authbg" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, ['--cB' as any]: '#1D4ED8', ['--c' as any]: '#2563EB', ['--cT' as any]: '#1D4ED8', ['--cD' as any]: '#7FB0FF' }}>
      <div className="card" style={{ width: '100%', maxWidth: 420, padding: 32, display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center', textAlign: 'center' }}>
        <div className="brand" style={{ padding: 0 }}><span>Cashew Global Markets</span></div>
        <p className="mu">Sign in with your Google account to continue.</p>
        <div ref={holder} style={{ minHeight: 44 }} aria-busy={busy} />
        {busy && <p className="mu" style={{ fontSize: 13 }}>Signing in…</p>}
        {msg && <p role="alert" className="dn" style={{ fontSize: 13 }}>{msg}</p>}
        <p className="mu" style={{ fontSize: 12, lineHeight: 1.5 }}>Market data is for information only and is not investment advice. By continuing you agree to the <Link href="/terms" style={{ color: 'var(--ac)' }}>Terms</Link> and <Link href="/privacy" style={{ color: 'var(--ac)' }}>Privacy Policy</Link>.</p>
      </div>
    </div>
  );
}
