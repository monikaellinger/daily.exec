# daily.exec

A daily 60-second briefing on the most important news in AI, startups, and big tech. Five stories, ~150 words each, summarized by Claude. Delivered to your phone as a push notification at the time you choose.

```
┌─────────────────────────────────────┐
│ daily.exec                          │
│ mon 27 apr 26 · top 5 in tech       │
│ ─────────────────────────────────── │
│ 01 · ai                             │
│ Anthropic releases Claude Opus 4.6  │
│ ...                                 │
└─────────────────────────────────────┘
```

## Stack

- **Next.js 14** (App Router) deployed on **Vercel**
- **Vercel KV** (Upstash Redis) for digest + push subscription storage
- **Vercel Cron** for the daily summarization + hourly notification fan-out
- **Anthropic Claude** (claude-sonnet-4-6) picks the top 5 and writes summaries
- **Web Push** (VAPID) — no app, no email, just a service worker

## Live preview (no setup)

Open `preview.html` in any browser to see the design with mock data. Tap **[ dark ]** in the top right to toggle the theme.

## Architecture

```
   ┌──────────────────────────────────────────────────────────────┐
   │  Vercel Cron — every day at 05:00 UTC                        │
   │     ↓                                                        │
   │  /api/cron/build-digest                                      │
   │     • Pulls 7 RSS feeds (AI / startups / big tech)           │
   │     • Sends ~30 candidates to Claude with editor prompt      │
   │     • Claude returns top 5 + ~150-word summaries             │
   │     • Persists Digest{date,stories[]} to Vercel KV           │
   │                                                              │
   │  Vercel Cron — every hour                                    │
   │     ↓                                                        │
   │  /api/cron/send-notifications                                │
   │     • For each subscriber: if local hour == their hour       │
   │       and we haven't sent today's digest → send push         │
   └──────────────────────────────────────────────────────────────┘

   ┌──────────────────────────────────────────────────────────────┐
   │  Browser                                                     │
   │     ↓                                                        │
   │  GET /  →  reads digest:latest from KV  →  renders top 5     │
   │                                                              │
   │  [ enable ] →  Notification.requestPermission()              │
   │            →  pushManager.subscribe(VAPID)                   │
   │            →  POST /api/push/subscribe (endpoint, hour, tz)  │
   │                                                              │
   │  /sw.js (service worker)                                     │
   │     • on `push`: showNotification(title, body)               │
   │     • on click: open /                                       │
   └──────────────────────────────────────────────────────────────┘
```

## Setup (about 15 minutes)

### 1. Install

```bash
npm install
```

### 2. Generate VAPID keys

```bash
npm run generate-vapid
```

Copy the output into `.env.local` (and into your Vercel project later).

### 3. Configure environment

Copy `.env.example` to `.env.local` and fill in:

```
ANTHROPIC_API_KEY=sk-ant-...        # from https://console.anthropic.com
NEXT_PUBLIC_VAPID_PUBLIC_KEY=...    # from step 2
VAPID_PRIVATE_KEY=...               # from step 2
VAPID_SUBJECT=mailto:you@example.com
CRON_SECRET=<random 32+ char string>
```

### 4. Run locally

```bash
npm run dev
```

Visit http://localhost:3000. The home page will show "waiting for today's digest" until you trigger a build:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/build-digest
```

That fetches RSS, calls Claude, stores the digest in memory (without KV), and the page refreshes with real content.

> Without `KV_REST_API_URL` set, storage falls back to in-memory — fine for local dev, but the digest disappears on restart.

### 5. Deploy

```bash
vercel
```

Then in the Vercel dashboard:

1. **Connect a KV store** (Storage → Create → KV). It auto-injects `KV_*` env vars.
2. **Add the rest of the env vars** (everything in `.env.example` except `KV_*`).
3. **Verify cron jobs** appear under Settings → Cron Jobs (defined in `vercel.json`).

The first build runs at 05:00 UTC the next morning. Trigger it manually in the dashboard if you want to see results sooner.

## What you can tune

- **RSS feeds** → `lib/sources.ts`. Add or remove feeds; each one is tagged with a category.
- **Claude's editorial voice** → `SYSTEM_PROMPT` in `lib/claude.ts`. The current prompt asks for sharp, declarative summaries with no hype words.
- **Selection criteria** (recency window, max candidates) → also in `lib/claude.ts` and `lib/sources.ts`.
- **Notification copy** → `buildPayload` in `lib/push.ts`.
- **Theme colors** → CSS variables at the top of `app/globals.css`.

## Notification support

| Browser                             | Works? |
| ----------------------------------- | ------ |
| Chrome / Edge / Brave on Android    | Yes    |
| Firefox on Android                  | Yes    |
| Safari on iOS 16.4+                 | Yes — but the user must "Add to Home Screen" first |
| Chrome / Edge / Safari on desktop   | Yes    |

The hourly cron is timezone-aware: each subscriber stores their preferred local hour and IANA timezone, so a 7 AM-local notification fires at the right moment regardless of where they are.

## File map

```
app/
  layout.tsx                              root layout, theme bootstrap, fonts
  page.tsx                                home — renders today's digest
  globals.css                             all styling (terminal monospace, dark/light)
  api/
    stories/route.ts                      GET today's digest as JSON
    cron/
      build-digest/route.ts               daily — fetch + summarize + persist
      send-notifications/route.ts         hourly — fan out push to subscribers
    push/
      subscribe/route.ts                  POST a new subscription
      unsubscribe/route.ts                POST endpoint to remove
components/
  ThemeToggle.tsx                         dark/light toggle (persists to localStorage)
  StoryCard.tsx                           one story
  NotifyButton.tsx                        VAPID subscribe flow + hour picker
lib/
  types.ts                                Story, Digest, StoredSubscription
  sources.ts                              RSS feeds + parser
  claude.ts                               Anthropic SDK + editor prompt + JSON parsing
  storage.ts                              Vercel KV wrappers (with in-memory fallback)
  push.ts                                 web-push helpers + tz utilities
public/
  sw.js                                   service worker (push + click)
  manifest.json                           PWA manifest
scripts/
  generate-vapid.mjs                      `npm run generate-vapid`
preview.html                              static design preview, no build needed
vercel.json                               cron schedule
```

## License

Do whatever you want with it. Attribution appreciated but not required.
# daily.exec
