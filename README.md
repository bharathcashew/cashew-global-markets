# Cashew Global Markets

Next.js port of the original market-heatmap app, built for hosting with per-user data.

## Screenshots

Sample data, test mode.

![World markets](docs/screenshots/markets.png)
![Heatmap](docs/screenshots/heatmap.png)
![Portfolio](docs/screenshots/portfolio.png)
![Trade journal](docs/screenshots/journal.png)
![Market analysis](docs/screenshots/analysis.png)
![Alerts and live TV](docs/screenshots/alerts.png)
![World markets, dark mode](docs/screenshots/markets-dark.png)

## Run locally
    npm install
    cp .env.example .env.local
    npm run dev
Open http://localhost:3000 and use the development login.

## What is real and what is a seam
- **Auth** (`lib/auth.ts`): Google sign-in (see below), Clerk, or a dev login for local work. Dev login is blocked in production and when Google sign-in is on.
- **Market data** (`lib/provider.ts`): returns labeled sample data. Implement `MarketData` with a licensed provider before customers see quotes.
- **Storage** (`lib/store.ts`): in-memory without `DATABASE_URL`, Postgres with it. Every row is keyed by `user_id`.
- **AI** (`lib/ai.ts`): needs `ANTHROPIC_API_KEY`, rate limited per user.
- **World map, News, Social, Connections** are built.
  - News reads RSS or Atom feeds you add. Only headlines and links are shown.
  - Social searches recent X posts with a bearer token you paste. It needs an X API plan that includes search. I tested it against a mock only, not the real X API.
  - Connections adds MCP servers over Streamable HTTP. Only tools marked read-only start on. Tools that can change things start off and need confirmation on every run. Tokens are stored encrypted with a key derived from `AUTH_SECRET`.
  - Feed and MCP URLs must be https and public. Private and metadata addresses are blocked.
- **Not built yet**: Reddit, StockTwits and Bluesky; exchange holidays on the map.

## Hosting: Vercel + Clerk + Neon
1. Push this folder to a GitHub repo and import it at vercel.com/new (framework: Next.js).
2. In the Vercel project, open Storage or Integrations and add **Clerk** and **Neon Postgres** from the Marketplace. This sets `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` and `DATABASE_URL` for you.
3. In the Clerk dashboard, turn on Google, Apple and email sign-in. Apple needs an Apple Developer account.
4. Add `AUTH_SECRET` (any long random string) and, for AI features, `ANTHROPIC_API_KEY`.
5. Deploy. Keep `MARKET_DATA_PROVIDER=sample` until a licensed provider is implemented.

## Alerts, voice and live TV
- **Alerts** (`/alerts`): price above or below, percent move, market open or close. Rules are saved per user and checked every minute while the app is open.
- **Voice**: uses the browser's built-in speech, so it costs nothing. It starts off on every page load because browsers need a tap first. Alerts based on sample data say "Sample data" aloud.
- **Live TV** (`lib/tv.ts`): YouTube's embedded player for Bloomberg TV and any YouTube link. CNBC opens in a pop-up window where the customer signs in with their own account, so the app never handles that login. Do not build a form that collects CNBC or TV-provider passwords. Confirm the channel IDs, that each channel still allows embedding, and that you have the right to show it to paying customers before launch. Bloomberg publishes licensing details at bloomberg.com/distribution.

## Legal pages
`/terms` and `/privacy` are public. Fill in the company name, contact email, governing law and effective date once in `lib/legal.ts`, replace the `[DATA PROVIDER]` line in the privacy page, and have a lawyer review the text before launch.

## Insider tape, Macro and Risk

- **Insider tape** reads the latest SEC Form 4 filings from EDGAR (free). Set `SEC_USER_AGENT` to your app name and a real contact email, which the SEC requires. Results are cached 15 minutes.
- **Macro** reads public FRED CSV downloads (free, no key). Cached one hour.
- **Risk** needs daily price history. The sample provider generates synthetic history and is labeled Sample data. Implement `history()` in `lib/provider.ts` for real numbers.

## Visitor assistant (chat, voice, request form)

A floating "Ask or send a request" button appears on every page, including the sign-in page. Visitors can chat with Claude about the site, optionally hear replies, and send a request (name, email, message) to you.

- Needs `ANTHROPIC_API_KEY` for chat. Without it the chat says to use the request form.
- Voice replies use ElevenLabs: set `ELEVENLABS_API_KEY` (and optionally `ELEVENLABS_VOICE_ID`). Without a key the browser's built-in voice is used. Replies are read aloud only when the visitor ticks Speak replies.
- Requests are saved in the database (or memory in dev). Set `REQUEST_WEBHOOK_URL` to a Slack-style incoming webhook to get each one in Slack. To read them, set `ADMIN_KEY` (16+ characters) and call `GET /api/requests` with header `x-admin-key`.
- Public endpoints are limited per IP: chat 30/hour, voice 40/hour, requests 5/hour.

## Sign in with Google

The same approach as the Cashew RE tracker. When these are set, every page needs a Google sign-in, and it takes priority over Clerk.

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | OAuth client ID from Google Cloud Console (type "Web application"). You can reuse the RE tracker's client. |
| `AUTH_SECRET` | A random string of 32 or more characters. Sign-in stays off until it is set. Changing it signs everyone out. |
| `ALLOWED_EMAILS` | Optional. Comma separated Google accounts allowed in. Leave it unset to let any verified Google account sign in. |

Remove `NEXT_PUBLIC_DISABLE_AUTH` (test mode), then redeploy. `NEXT_PUBLIC_` values are built into the page, so a redeploy is needed after changing them.

In Google Cloud Console, open APIs and Services, then Credentials, open the OAuth client, and add your site address (for example `https://cashew-global-markets.vercel.app`) under Authorized JavaScript origins. Add `http://localhost:3000` too for local work.

How it works: the page shows Google's button. `app/api/auth/google` checks the Google ID token with Google, confirms the audience is your client ID and the email is verified, then sets a signed, HttpOnly cookie that lasts 30 days. Each user's data is stored under `google:<email>`.

## Macro data

The Macro page reads FRED. Set `FRED_API_KEY` (free: create an account at fred.stlouisfed.org, then My Account, API Keys) to use the official API. Without it the page falls back to FRED's public CSV download, which FRED can slow down or block from cloud servers. Failed series are listed at the top of the page and in the Vercel logs.

## Signals

The Signals page takes one ticker and shows:
- **Price and moving averages**: price with 20, 50 and 200 day averages and a Bollinger band (20, 2).
- **RSI (14)**: gauge plus history, with 30 and 70 lines.
- **MACD (12, 26, 9)**: MACD, signal line and histogram.
- **Signal**: Buy, Sell or Hold from five plain rules (price vs the 20 and 50 day averages, 50 vs 200 day, MACD vs signal, RSI zones), with a strength gauge and the list of rules.
- **Risk / reward**: entry, a stop 2 average daily moves away and a target 3 away.
- **News sentiment** (optional, uses `ANTHROPIC_API_KEY`): Claude picks the headlines about the company from your RSS feeds and scores each one. Shows an overall gauge, a breakdown by source and the scored headlines.

All indicators are computed in `lib/signals.ts` from daily closes. They use the market data provider, so they show sample data until a licensed provider is added in `lib/provider.ts`. The idea comes from the "Financial Signals Dashboard" article. Its social media radar was left out because there is no reliable free data source for it.

## World map layers

Countries with an exchange are highlighted while that market is open. Optional layers (saved per browser): main container shipping lanes (approximate, not live), the 25 busiest container ports sized by 2024 volume (Lloyd's List figures via Wikipedia), and chokepoints. Live vessel positions need a paid AIS feed such as Datalastic or VesselFinder; aisstream.io, the common free option, shuts down on 31 December 2026.
