# Expense Ledger

A personal money-and-habits tracker you install on your phone as an app (PWA). Built with
Next.js (pages router) + Postgres on Neon, deployed on Vercel — all on free tiers.

## Features
- **Home:** a "left to spend today" ring, swipeable cards (money, sugar streak — mark today
  right there — movies, savings goal, mini challenge), the day's top insight, today's entries.
- **＋ quick add** (centre of the bottom bar): big keypad, category chips, one-tap "usual"
  suggestions, paste a bank/UPI SMS, voice, receipt photo, split the bill (adds IOUs).
- **Insights:** this month vs last, where the money went, plain-language observations,
  money × movies × diet patterns, and a monthly **Wrapped** story you can share.
- **Me:** level & badges, mini challenges (no-delivery week, daily cap, no-spend weekend…).
- **Smarter money:** "Can I afford it?", spending calendar, subscriptions finder, envelope
  jars from category limits, categories learned from your own history.
- **Reminders:** 9 PM nudge if nothing's logged (or you went over), bills due tomorrow with a
  one-tap UPI pay page, weekly server backups (last 4 kept, restorable from Settings).
- **Accounts & cards:** bank, UPI, cash, wallets and credit cards, each with its own balance;
  pick which one paid in quick-add; transfers and "pay card bill" never count as spending.
  Cards show the billing cycle: bill due, due date, unbilled, limit used, with reminders
  3 days and 1 day before the due date. Card logins (link + username) and an **encrypted vault**
  for card number, CVV, PINs and passwords: sealed on the phone with a passphrase
  (PBKDF2 + AES-GCM, `lib/vault.js`), so the server and backups only hold ciphertext. A
  forgotten passphrase can't be recovered.
- **Loans & EMIs:** outstanding, EMIs left, payoff date, and "what if I prepay ₹X".
- **Net worth:** cash + accounts + investments + money owed to you, minus cards, loans and
  IOUs, with a monthly trend.
- **Refunds & cashback** linked to the original expense (category totals stay right).
- **Trips & events:** tag expenses (automatic while a trip is on); total, per person, per day.
- **Tax deductions:** tag expenses 80C / 80D / HRA…; per financial-year summary with limits and
  a CSV for your CA.
- **Smart checks:** unusual-spend alerts, a duplicate warning in quick-add, a month-end
  forecast vs your budget, bank/card **statement CSV import** (safe to re-run), and
  plain-English search ("food last month over 500").
- **Habits:** daily check-ins, streaks, a goal of N days a week.
- **Health:** weight, sleep (from bed/wake times), mood, steps, water; weight trend, and how mood
  and sleep line up with spending.
- **Diet (free, offline):** ~75 common Indian foods, daily calorie/protein/sugar targets by goal,
  a rule-based 7-day plan (veg / egg / non-veg) with a priced shopping list, and an "Ask Claude"
  button that copies your week into a prompt for the free Claude app.
- **Renewals & documents:** insurance, PUC, licence, passport, rent… with reminders 30/7/1/0 days
  before; warranties with a bill photo; ID documents with numbers sealed in the vault.
- **Vehicles:** fuel log, real mileage (full-tank method), fuel cost per km, service due by km.
- **People:** birthdays and anniversaries (reminder a week before and on the day, WhatsApp
  wishes), gift history and budget, and things you've lent out.
- **More movie info (free sources, each optional):** IMDb / Rotten Tomatoes / Metacritic (OMDb),
  budget vs box office and a summary (Wikidata + Wikipedia, no key), exact episode air times
  (TVmaze, no key), logos (fanart.tv), subtitle languages (OpenSubtitles), YouTube review videos,
  and a one-time Trakt import. Settings → Movie data sources shows which are on (`lib/movieApis.js`).
- **Movies, more:** "Tonight" (mood, time, company → three films on your apps), "For you", IMDb / RT
  and sorting on the watchlist, Friday releases push, cheapest way to watch, snacks vs tickets,
  theatre-pass check, over-budget warning, heatmap, people stats, rewatches, on this day, movie-night
  dates in shared lists; **Movie corner** has the ranking game, quiz, ticket stubs, taste match and
  Letterboxd / IMDb import (`lib/movieLab.js`, schema v13).
- **Motivation** (`lib/motivation.js`, schema v14): Today's 3 and a daily score (Home), reasons, letters to
  future you, streak freezes, 3-day comebacks, tiny habits, coins & reward shop, skip jar, garden, treat
  unlocks, then vs now, goal dates, records, what helps you, proud wall, buddies, team challenges,
  promises, focus timer, Sunday reset. Morning note and never-miss-twice are opt-in.
- **Review studio** (`/review-studio`, `lib/reviewCards.js`): Instagram cards (post 4:5, story 9:16,
  carousel) in text-only, your-photo, poster or press-kit style, your handle/colours/font, captions in
  English / Telugu with hashtags, automatic credits, a press-kit folder (with who gave permission), and a
  commercial mode that keeps studio posters and TMDB data off cards (facts from Wikidata instead).
- **Running the channel** (`lib/channel.js`, schema v15): 10 post formats (review, this vs that, top list,
  weekly roundup, OTT picks, year in review, story poll, prediction vs verdict, quote, rate card), a week
  plan (releases, unreviewed films, drafts), ideas, follower requests, grid preview, release-day
  checklist, post stats → what works and best time to post, follower growth, channel income/costs by FY
  (also on Tax), brand deals, ASCI "#ad" label, reply templates, giveaway draw. Optional Instagram
  connection (`IG_ACCESS_TOKEN`, `lib/instagram.js`): stats sync, daily follower count, posting from the app.
- **More channel tools** (`lib/channelMore.js`, schema v16): Reels made from your cards on the phone
  (`lib/reelVideo.js`), 7 more formats (rating breakdown, interval report, "if you liked", director/actor
  ranked, expectation vs reality, web series, release countdown), score breakdown + spoiler slides on
  reviews, hooks and hook types in Stats, hashtag sets, captions for Threads / X / WhatsApp / YouTube,
  content mix and a weekly posting streak, scoring habits vs TMDB users, collabs, post reminders (7 AM).
  With Instagram connected: scheduled auto-posting, Reels from the app, a comments inbox, audience, and
  Story stats saved before they vanish. Public pages (off until you switch them on under Brand):
  `/c/<address>` link-in-bio with a review-request form, and `/c/<address>/kit` live media kit.
- **Posters:** "Poster" (small, credited) on every format with a film (both films on This vs that, a
  thumbnail per list row, one per carousel slide), and "Full poster" (fills the card). Both need the TMDB key
  and are off in commercial mode.
- **Windows app** (`desktop/`, Electron): the live app in its own window, wide studio layout, images and
  Reels saved to `Pictures\Review studio`, keyboard shortcuts. See `desktop/README.md`.
- **Scheduled posting** needs an outside scheduler (Vercel's free cron runs once a day): on cron-job.org,
  call `https://<your app>/api/cron-ig?secret=<WATER_NOTIFY_SECRET>` every 10–15 minutes. It also rides
  along on `/api/notify-water`. A post goes out on the first run after its time.
- **Streaming check:** apps you pay for vs what you watched on them in 90 days (on Shows).
- **Sunday summary** push, a "coming up" card on Home, CSV export from Search, more app-icon shortcuts.
- **Cards, smarter:** reward % per category, points & expiry, annual-fee waiver progress, and
  "Which card should I use?" for a purchase.
- **Live mutual funds** (mfapi.in, free): search a fund, enter units, value follows the daily NAV
  into net worth. **Other currencies** in quick-add at that day's rate (Frankfurter / ECB).
- **Settle up by UPI:** your UPI ID in IOU reminders; "₹ Pay" opens your UPI app with the amount.
- **PDF statements** (even password-protected) are read on the phone with pdf.js.
- **Medical:** medicine reminders (via the frequent water-reminder ping), stock & refill alerts,
  visits/reports with photos, and an **emergency card** viewable from the lock screen.
- **Home upkeep:** maintenance reminders (AC service, RO filter…), utility meters (units/month,
  ₹/unit, unusual months), grocery list (can fill from the diet plan), things you own.
- **Goals** (savings from an account, weight, habit days, anything), **Wishlist** with the
  30-day rule, **Journal** (a line a day with mood), and "your year beyond money" on the Year page.
- **Language:** English / తెలుగు / हिन्दी for the bottom bar and Me page (more to come).
- **Shared spaces:** split costs with a flatmate or partner through a private link — they
  only see that space, no PIN or account needed.
- **Ledger:** log expenses by typing, voice, quick-add, or with a receipt photo. Wallet balance
  (top-ups or "set balance"), recurring expenses and income, budget rules, a savings goal.
- **Movies:** what you watched, ticket and snack costs, theatre or streaming service, your
  opinion vs. the public's, and a watchlist.
- **Sugar challenge:** a daily no-sugar streak with savings and history.
- **IOUs**, search, insights, a monthly report and a year in review.
- **Phone-app features:** installable, works offline (changes queue and sync later), push
  notifications, PIN lock with optional fingerprint/face unlock, light and dark themes.
- **Backup:** export everything (receipts included) to JSON from Settings, and import it
  again. Import skips records you already have, so it's safe to run more than once.

## Project layout
| Path | What it is |
|---|---|
| `tests/e2e/*.e2e.mjs` | Browser tests (`npm run e2e`): the real app on an in-memory database, driven by Playwright. |
| `pages/*.js` | One file per screen. `_app.js` is the shell: bottom nav, lock screen, offline sync. |
| `pages/api/data.js` | The single data API. `?type=` / `body.type` picks the resource; GET/POST/PUT/DELETE. |
| `pages/api/cron-*.js` | Daily jobs run by Vercel Cron (see `vercel.json`). |
| `pages/api/notify-water.js` | Water/sugar reminders, called by an external scheduler with `?secret=`. |
| `lib/db.js` | All SQL. Creates and migrates tables automatically (see `SCHEMA_VERSION`). |
| `lib/auth.js` | PIN hashing and the session cookie. |
| `lib/dates.js` | Server-side "today" in the app's timezone. |
| `lib/offlineQueue.js` | Browser-side queue for changes made offline. |
| `public/sw.js` | Service worker: offline fallback and push notifications. |
| `schema.sql` | Reference copy of the table definitions (the app applies them itself). |
| `TODO.md` | Known issues and their status. |

## Security model
- Set a **PIN** in Settings. After a correct PIN, the server sets a signed, HttpOnly session
  cookie (30 days, renewed while you use the app). Every API call without it gets `401`.
- Changing the PIN signs out every other device.
- The PIN is stored as a salted scrypt hash.
- **With no PIN set, the API is open to anyone who has the URL**, so set one.
- Cron endpoints only run when called with Vercel's `CRON_SECRET`.

## Environment variables
| Name | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Neon Postgres connection string (set automatically by the Vercel ↔ Neon integration). |
| `CRON_SECRET` | yes, for cron jobs | Any long random string. Vercel sends it to cron endpoints automatically; without it the daily jobs refuse to run. |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | for push | Generate with `npx web-push generate-vapid-keys`. |
| `WATER_NOTIFY_SECRET` | for water reminders, scheduled Instagram posts | Shared secret for `/api/notify-water?secret=…` and `/api/cron-ig?secret=…`. |
| `APP_HOST` | no | Public address Instagram fetches scheduled images from (defaults to Vercel's production domain). |
| `OMDB_API_KEY`, `FANART_API_KEY`, `OPENSUBTITLES_API_KEY`, `YOUTUBE_API_KEY`, `TRAKT_CLIENT_ID` | optional | Free keys for extra movie info; see `.env.example`. Each feature stays hidden until its key is set. |
| `AUTH_SECRET` | no | Session signing secret. If unset, one is generated and stored in the database. |
| `TMDB_API_KEY` | no | Free key from themoviedb.org (v3 key or v4 read token) for real movie posters. Without it, posters are generated tiles. |
| `APP_TIMEZONE` | no | Defaults to `Asia/Kolkata`. Decides when "today" starts for recurring items and reminders. |

## Deploy
1. Push the repo to GitHub, then on vercel.com: **Add New → Project** and import it.
2. In the project, go to **Storage → Create Database → Neon (Free)** and connect it. This sets `DATABASE_URL`.
3. Under **Settings → Environment Variables**, add `CRON_SECRET` (and the push variables if you want notifications).
4. Redeploy. Tables are created on the first request.
5. Open the app, go to **Settings**, and **set a PIN**.

## Local development
```
npm install
cp .env.example .env.local   # paste DATABASE_URL (and any other variables) into it
npm run dev                  # http://localhost:3000
npm test                     # unit tests (vitest)
npm run lint                 # ESLint (next/core-web-vitals)
```

## Notes
- Built-in categories live in `CATEGORIES` at the top of `pages/index.js`. You can add custom ones in Settings.
- Currency formatting (₹, Indian digit grouping) lives in `fmt()` in `lib/format.js`.
- Receipt photos are compressed on the phone (`lib/receiptImage.js`) and stored in the
  database. The expense list only loads them when you open one.
