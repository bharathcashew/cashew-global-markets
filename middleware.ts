import { NextResponse, type NextRequest } from 'next/server';
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

const isPublic = createRouteMatcher(['/signin(.*)', '/terms', '/privacy', '/api/health', '/api/agent/(.*)', '/api/requests']);
const clerk = clerkMiddleware(async (auth, req) => {
  if (!isPublic(req)) await auth.protect();
  if (req.nextUrl.pathname === '/') return NextResponse.redirect(new URL('/markets', req.url));
});

// Cookie gate for Google sign-in and the dev login: pages need a session cookie. API routes verify its signature.
function dev(req: NextRequest) {
  const has = req.cookies.get('cgm_session')?.value;
  const p = req.nextUrl.pathname;
  if (p.startsWith('/api')) return NextResponse.next();
  if (!has && !p.startsWith('/signin') && p !== '/terms' && p !== '/privacy') return NextResponse.redirect(new URL('/signin', req.url));
  if (has && p === '/') return NextResponse.redirect(new URL('/markets', req.url));
  return NextResponse.next();
}
// Test mode: no sign-in at all.
function open(req: NextRequest) {
  const p = req.nextUrl.pathname;
  if (p === '/' || p.startsWith('/signin')) return NextResponse.redirect(new URL('/markets', req.url));
  return NextResponse.next();
}
export default process.env.NEXT_PUBLIC_DISABLE_AUTH === '1' ? open : process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ? dev : process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? clerk : dev;
export const config = { matcher: ['/((?!_next|.*\\..*).*)', '/(api|trpc)(.*)'] };
