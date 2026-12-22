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
- **Auth** (`lib/auth.ts`): dev login only. Replace `getUserId()` with Clerk, Auth.js or similar for Google, Apple and email. Dev login is blocked in production.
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
