# Hunch

A daily trivia game where you bet on your own confidence. Eight questions a day, the same for everyone. You start with 100 chips; pick an answer, then stake on being right.

- **Stack:** Vite + TypeScript + Preact (the only runtime dependency). No UI framework, no animation library, no game engine.
- **Platforms:** web/PWA first, wrapped with Capacitor for iOS and Android.
- **Backend:** none in v1. Puzzles are static JSON; stats live in `localStorage` behind a swappable storage interface.

## Run it

Needs Node ≥ 22.18 (the tests use Node's built-in TypeScript type-stripping).

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173. In dev you can time-travel to any puzzle day with `?date=2026-12-09` (dev builds only).

| Script | What it does |
|---|---|
| `npm run dev` | Dev server with HMR |
| `npm run build` | Validate puzzles → typecheck → production build → size report (fails if over budget) |
| `npm run preview` | Serve the production build locally (service worker active) |
| `npm test` | Engine, share-card, stats and date tests (`node:test`, no test framework) |
| `npm run validate` | Check every puzzle file against the schema and the easy→hard odds rule |
| `npm run size` | Gzip size report for `dist/` against the budget |

To clear your progress while testing, run `localStorage.clear()` in the console.

## Project layout

```
src/
  config.ts            LAUNCH_DATE (puzzle #1) and share URL
  game/                Pure game logic — no DOM, no storage
    types.ts           Puzzle / Question / GameState / Turn
    rules.ts           Rule sets ("modes"): start chips, min stake, big-bet ratio, quick stakes
    engine.ts          newGame, lockIn, stake clamping, emoji tile classification
    share.ts           Spoiler-free share text
  data/
    storage.ts         Async KV interface + localStorage implementation (swap for a backend)
    history.ts         Results, in-progress game, stats & streaks
    puzzles.ts         PuzzleSource interface + static-JSON implementation
    date.ts            Local-midnight date keys, puzzle numbering, countdown
  services/            Haptics, share sheet/clipboard, motion helpers, theme
  components/          Header, icons (inline SVG), count-up hook, countdown, burst, toast
  screens/             Home, HowTo, Game (question + stake + reveal), Results
  app.tsx              Routing/state for the day
sw/sw.js               Service worker template (precache list injected at build)
public/puzzles/        One JSON file per day
scripts/               Puzzle validator, size report, icon renderer
test/                  node:test suites
```

### Built to extend

- **Backend / accounts:** `KV` (storage) and `PuzzleSource` are async interfaces. A network-backed implementation drops in without touching screens. `ResultRecord` is already the payload you'd POST.
- **Friend leagues:** results are self-contained records (date, mode, chips, per-turn stakes), ready to submit and compare.
- **"% of players got this right":** add an optional stats source next to `PuzzleSource` and render it in the reveal sheet. The reveal already has a slot (the fun-fact line).
- **Themed days:** puzzles take an optional `theme` string, already shown as a pill on Home.
- **Extra game modes:** add a `Rules` entry in `game/rules.ts`. History, progress and stats are already keyed by `mode`.

## Puzzles

`public/puzzles/YYYY-MM-DD.json`:

```json
{
  "date": "2026-12-03",
  "number": 1,
  "theme": "optional",
  "questions": [
    {
      "question": "What is the capital of Australia?",
      "options": ["Sydney", "Canberra", "Melbourne", "Perth"],
      "correctIndex": 1,
      "odds": 1,
      "category": "Geography",
      "funFact": "Canberra was purpose-built as a compromise…"
    }
  ]
}
```

- Eight questions per day, easy → hard. `odds` is 1 (Evens), 2 (2/1) or 3 (3/1) and must never go down through the day. The sample days use Evens ×3, 2/1 ×3, 3/1 ×2. (Hunch #1, 2026-12-03, launched with five questions and keeps them, so recaps stay correct for anyone who played it.)
- `number` = days since `LAUNCH_DATE` + 1, so launch day is Hunch #1. `npm run validate` checks this.
- The 14 sample days run from **2026-12-03 (#1) to 2026-12-16 (#14)**. On a day with no file, Home shows "No puzzle today".
- The day switches at the player's **local** midnight. An open app rolls over when the countdown hits zero, or when it comes back to the foreground.

### Monthly packs & the monthly refresh

You write one file per day. The build bundles each month into `puzzles/YYYY-MM.json`, and the dev server generates these on the fly. The app downloads the current month in **one request**, and the service worker keeps it offline, so every day of that month works without a connection. During the last week of a month, the app also pulls down next month's pack. If a pack is missing, the app falls back to the single day file.

**Monthly refresh:**
1. Add next month's files to `public/puzzles/` (`YYYY-MM-DD.json`, 8 questions each).
2. Run `npm run validate`. It checks every file and warns about **gaps** and when content **runs out** (any time it's under 7 days away).
3. Push to `main`. The site redeploys, and players pick up the new pack automatically.

Trade-off: a whole month of answers is now on each device, so anyone who opens the browser's devtools can read ahead. Only a backend fixes that.

## Rules (v1)

- Start with 100 chips. Minimum stake is 10, maximum is your whole stack. With fewer than 10 chips left you must go all in.
- Right: win stake × odds. Wrong: lose the stake. At 0 chips you're bust and the game ends.
- **Hedge:** tap *Hedge*, then a second answer, to split your stake between two answers (10–50% on the hedge, at least one chip on each side). The portion on the right answer pays at the odds, and the other portion is lost. That makes hedging insurance: on an evens question, a 90/10 hedge turns +100 into +80 if you're right, and −100 into −80 if your hedge was. You can hedge on at most two answers, because covering all four at 3/1 would just be a guaranteed break-even.
- Share emoji (judged on the net result, so hedges count by what they actually won or lost): 🟢 up · 🔥 up with a stake ≥ 50% of your stack · 🟡 up at the minimum stake, or a hedge that broke even · 🔴 down · 💀 down with a stake ≥ 50%.
- Statistics: a **win** means finishing above 100 chips. The **streak** counts consecutive days played.
- One play per day. Progress is saved after every lock-in, so a refresh resumes the game instead of letting you replay a question.

## PWA

`npm run build` writes `dist/sw.js` with a precache list of every built asset plus the icons and manifest. Its version hash changes whenever any of them change.

- The app shell is cache-first, so it works offline once loaded. A new deploy installs in the background and is used on the next launch.
- Puzzles are cache-first and refreshed in the background. After loading, the app prefetches **tomorrow's** puzzle in idle time, so the next day also works offline.
- The manifest includes SVG, 192 and 512 PNG, maskable and Apple touch icons. To regenerate the PNGs after changing `public/icons/icon.svg`, run `node scripts/make-icons.mjs` (needs Playwright).

## Polite Carrot boot screen

The startup lockup (carrot mark plus wordmark on black) is the same one Color Sort uses. The assets are in `public/brand/`, the markup and a small inline script are at the top of `<body>` in `index.html`, and the styles are at the end of `src/styles.css`.

- It is shown once per tab session (`sessionStorage` key `hunch:boot`), so a reload doesn't replay it. It fades 1.35 s after `load`, or after 0.1 s with reduced motion, and is removed from the DOM. A 4 s failsafe removes it regardless.
- It is `aria-hidden` and `pointer-events: none`. The crawlable `#seo` content underneath is unchanged.
- Cost: about 15 KB of SVG (precached by the service worker); Lighthouse performance 99.

## Deploy to GitHub Pages

`.github/workflows/pages.yml` runs on every push to `main`, or manually from the Actions tab. It runs the tests, builds the game, and force-pushes the compiled site to the **`gh-pages`** branch.

One-time setup: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `gh-pages`, folder `/ (root)`**.

Don't point Pages at `main`. That branch holds the un-built source, which browsers can't run, so you get a blank page.

The site is served at **https://hunch.politecarrot.com/**, a custom domain set in Settings → Pages.

- **`public/CNAME`:** holds the domain, and the build copies it into `gh-pages`. Don't delete it. Each deploy replaces the whole branch, so without it the custom domain would be removed.
- **Old addresses:** GitHub sends a 301 from every old `https://polite-carrot.github.io/Hunch/…` address to the same path on the new domain, query string included. Old share links, challenge links (`?c=…`) and answer pages all keep working.
- **Site root:** the site is at the domain root, so the build uses no `BASE_PATH`. It still supports one, for hosting under a sub-path. To try a sub-path build locally:

```bash
BASE_PATH=/Hunch/ npm run build && BASE_PATH=/Hunch/ npm run preview
```

Pages serves files with a 10-minute cache. That's fine here, because the service worker controls caching for returning players.

## The clock

Each question has **25 seconds** (`seconds` in `src/game/rules.ts`; 0 turns it off). It applies to the daily and to levels.

- **When it runs:** only while picking and staking. The arm push and the reveal aren't timed.
- **Out of time with an answer picked:** that bet locks in exactly as set, hedge included.
- **Out of time with nothing picked:** the minimum stake (10) is forfeited (`timeOut` in `src/game/engine.ts`, tested). That can bust you if you're down to your last chips.
- **Running out:** the last five seconds go red, with a tick and a haptic each second.
- **No pausing:** the start time is saved (`hunch:timer:*`), so leaving the app or reloading doesn't reset the clock and you can't look things up in another tab. A resumed question gets what's left, but at least 5 seconds. Restarting a level from scratch gives a fresh clock. The code is `src/components/useQuestionTimer.ts`.

## Layout on tablets, laptops and landscape phones

In landscape on anything 700 px or wider, the game is two columns: the question and answers on the left, the stake / reveal panel on the right. The panel never covers an answer, so hedging always works. Short phones in portrait shrink the stake panel to its last row while you're choosing a hedge answer, so all four answers are tappable.

## Sound and the dealer

- **Sound:** `src/services/sound.ts` synthesises everything with Web Audio, so there are no audio files:
  - a tap when you pick, and a chip clink for each chip that moves on the stake slider;
  - a slide and clatter as the arm pushes the pot;
  - a "ka-ching" when winnings land, a low note for a wrong answer, a falling phrase for bust, and rising pings for stars.
- **Mute:** the speaker button on Home, Levels and in-game. The choice is saved as `hunch:sound`. On iOS the ring/silent switch is respected, and the audio device is released after 2.5 s of quiet.
- **Settling bets:** after the reveal, the dealer's arm rakes losing chips back off the table, then pushes any winnings up into your stack (`dealerSweep` in `src/components/dealerArm.ts`). The chip count in the header waits until the chips arrive. Tapping Next mid-animation cancels it cleanly. With reduced motion there's no arm, and the result appears at once.

## Settings

The gear on Home opens Settings (`src/screens/Settings.tsx`):

- **Appearance:** Light, Dark or Auto. Auto follows the device's light/dark setting, including its automatic night switch, and updates live. Stored in `hunch:theme` (`light` / `dark` / `system`; dark if unset). An inline script in `index.html` applies it before first paint.
- **Sound:** on/off (`hunch:sound`). The game screen and Levels keep a quick mute button too.
- **Vibration:** on/off (`hunch:haptics`). Only shown where the device can vibrate: the native app, or Android browsers (iOS Safari has no vibration API).
- The background falling chips (`src/components/fallingChips.ts`) are hidden automatically when the device asks for reduced motion.

## Levels

Alongside the daily puzzle there are **level packs**: Geography, Science, Space, Nature, History, Words, General Knowledge and Maths, with 10 levels each. Maths uses only hard and extra-hard questions, so every Maths level pays 2/1 or 3/1.

- **Rules:** a level plays exactly like the daily (100 chips, 8 questions, same stakes and hedging), and levels get harder through a pack.
- **Stars:** finish without going bust for ★, reach 200 chips for ★★, 400 for ★★★. The best score per level is kept (`levels.v1` in storage).
- **Unlocking:** any star unlocks the next level. Every pack's level 1 is open from the start.
- **Saved runs:** a level in progress is saved after every answer (`levels.run`), so leaving or closing the app shows "Continue level N". A run is dropped if that level has since been re-dealt.
- **Challenge links:** the level-complete screen has a Challenge button. It shares a spoiler-free result with a link like `?c=maths.4.920`. Opening it drops a friend straight into that level, even if it's locked for them, and their result screen says whether they beat the score. The code is in `src/game/challenge.ts` (tested).
- **Code:** `src/game/levels.ts` holds the star rules (tested), `src/data/levels.ts` handles loading and progress, and the screens are `src/screens/Levels.tsx` and `src/screens/LevelDone.tsx`.
- **Content:** packs are JSON in `public/puzzles/levels/` (`index.json` plus one file per pack, about 7 KB gzipped each). They're fetched when opened and cached by the service worker. Because they sit next to the daily puzzles, the app picks up new levels from the hosted URL without a store update.

### Question bank and `npm run content`

Level packs and every daily puzzle from 5 December onwards are dealt from the **Endless Puzzle question bank** (about 7,400 fact-checked questions), copied into `content/endless-bank/`. The bank isn't shipped to players.

```bash
npm run content
```

- **What it does:** tops up every pack to its `levels` count, and adds daily puzzles for any missing day up to the end of next month. Pass `-- --until 2027-06-30` to go further.
- **Stable:** existing levels and day files are never changed, so players' stars and past answer pages stay valid.
- **No repeats:** no fact is used twice across all levels and days, including the hand-written early days.
- **Odds:** bank difficulties map to odds as normal → Evens, hard → 2/1, extra hard → 3/1.
- **Difficulty:** tuned for adults. The bank's easy tier is never used. Levels blend from mostly normal (level 1) to mostly hard and extra hard (level 10), and no level gets two sums of the same kind. A daily puzzle is normal ×3, hard ×3, extra hard ×2 across 8 categories, with maths always in one of the hard or extra-hard slots.
- **Maths:** easy and normal maths is binned. What's used is the bank's hand-written hard and extra-hard maths, plus the harder generators (`MATHS_GENERATORS`: BODMAS traps, two-digit multiplication, cubes, powers of 2, primes, brackets, Roman-numeral years). Generated sums are worked out, so they can't be wrong. About one maths question in three is generated, which means maths never runs out.
- **Settings:** to add a pack or grow one, edit `PACKS` in `scripts/build-content.mjs` and run the command again.

The monthly refresh is now `npm run content`, then commit.

The original hand-written puzzles for 5–16 December were replaced before anyone played them. They're kept in `content/handwritten/` (96 questions, including Sport and UK culture, which the bank doesn't cover) for a future pack. 3 and 4 December keep their hand-written questions because they'd already been played. The service worker's puzzle cache name (now `hunch-puzzles-v4`) is bumped whenever unplayed puzzles are re-dealt, so devices drop the old copy.

## SEO & sharing

- **Site URL:** set `VITE_SITE_URL` in `.env` (currently the GitHub Pages URL). It's used for the share link, the canonical URL, social preview tags, `robots.txt` and `sitemap.xml`. Change it if you move to a custom domain.
- **Share text:** ends with a challenge and a link to that day's share page: `Think you can beat me? 👉 <site>d/15/` (or `Think you can do better?` after a bust).
- **Share pages and day images:** `/d/<number>/` exists only for its link preview. It shows that day's image (`public/og/YYYY-MM-DD.jpg`: "Hunch #15 · Thursday 17 December · Can you beat my score?") and redirects straight to the game. It is `noindex` and contains no answers, so every day is built ahead.
  - After `npm run content` adds days, run `NODE_PATH=$(npm root -g) node scripts/make-og.mjs` to render the new day images (existing ones are kept; `--all` redoes them). A day without an image falls back to `og.jpg`.
- **Crawlable content:** `index.html` contains a static, server-visible version of the home screen hero plus a "How to play" section. The app replaces it on boot without any layout shift.
- **Metadata:** title, description, Open Graph and Twitter cards, the `og.jpg` preview image (1200×630, regenerate with `node scripts/make-og.mjs`), and `WebApplication` structured data.
- **Answer pages (the main source of search traffic):** every past day gets a static page at `/answers/YYYY-MM-DD/`, titled e.g. "Hunch #12 answers – Monday 14 December 2026". It lists the questions, options, answer and fun fact, with `Quiz` structured data and prev/next links. The archive at `/answers/` lists them all, and the sitemap includes every page.
  - **No spoilers:** a day is only published once it has ended everywhere on Earth, 36 hours after it starts in UTC.
  - **Nightly publishing:** the Pages workflow rebuilds every day at 12:20 UTC to publish the newest day.
  - **Code:** the generator is `build/answers.ts`. Set `ANSWERS_NOW=YYYY-MM-DD` to preview future pages locally.
  - **Not cached:** answer pages are plain HTML and the service worker leaves them to the network.
- **Today's answers (`/answers/today/`):** one stable URL for "hunch answers today". Search engines see the latest published day. A player who has finished today's puzzle on that device also sees today's answers, read from their own history in localStorage, marked with what they got right. The web Results screen links to it ("Every answer with its fun fact →").
- **Structured data:** answer pages carry `Quiz` plus `BreadcrumbList`, an Open Graph image (that day's image) and a large Twitter card.
- **Links in:** Home and the crawlable `index.html` block both link to `/answers/`, and both `index.html` and every answer page link to `/answers/today/`.
- **Lighthouse:** SEO 100 on the app and on answer pages.
- **Google Search Console:** to get indexed, add the site as a URL-prefix property, verify it (HTML-tag method: add the `<meta name="google-site-verification">` tag to `index.html`), then submit `sitemap.xml`.
- **Own domain:** `robots.txt` and `sitemap.xml` are at the domain root, where crawlers look. In Google Search Console, add `https://hunch.politecarrot.com/` (a Domain property for `politecarrot.com` also works) and submit the sitemap.

## Wrap with Capacitor (iOS & Android)

`capacitor.config.json` is already in the repo (`webDir: dist`). The Capacitor packages aren't installed yet. They're only needed for native builds and add nothing to the web bundle.

1. Install Capacitor and the plugins the app uses:

   ```bash
   npm i @capacitor/core @capacitor/haptics @capacitor/share @capacitor/local-notifications @capacitor-community/in-app-review
   ```

   ```bash
   npm i -D @capacitor/cli @capacitor/ios @capacitor/android
   ```

2. Point the app at your hosted puzzles, so new days arrive without an app-store update. Create a `.env.production.local` file containing:

   ```
   VITE_PUZZLE_BASE=https://hunch.politecarrot.com/puzzles/
   ```

   The host must send CORS headers that allow `capacitor://localhost` (iOS) and `https://localhost` (Android).

3. Build and add the platforms:

   ```bash
   npm run build
   ```

   ```bash
   npx cap add ios
   ```

   ```bash
   npx cap add android
   ```

4. After each web build, sync and open the native project:

   ```bash
   npm run build && npx cap sync
   ```

   ```bash
   npx cap open ios
   ```

   ```bash
   npx cap open android
   ```

**How native features hook in:** the app never imports `@capacitor/*`. It reads `window.Capacitor.Plugins` at runtime (`src/services/native.ts`), so the web bundle has zero Capacitor code. In the native app you get Haptics (a tick on slider detents and answer picks, impact on lock-in, success/error on reveal) and the native Share sheet. On the web, haptics fall back to `navigator.vibrate` (Android only) and sharing falls back to the Web Share API on touch devices, or clipboard plus a toast on desktop. The service worker is skipped inside the native shell.

### Daily reminder (native app)

After a player's first finished game, Results offers a "Daily reminder?" card. Tapping "Remind me" asks the OS for notification permission. Nothing is asked on first launch. Once the card is answered, it becomes a one-line on/off switch.

- `src/data/reminders.ts` plans the notifications. It's a pure function, covered by `test/reminders.test.ts`.
- **What gets scheduled:** one-off local notifications at **6:30pm local time** for the next 14 days. Today is skipped once it's been played or 6:30pm has passed.
- **Kept up to date:** the schedule is rewritten on every launch and after every game, so a player who has already played is never nudged.
- **Lapsed players:** someone who stops opening the app still gets two weeks of reminders, then they stop.
- **Streak wording:** the next reminder that could break a streak says "Don't lose your N-day streak".
- **Settings:** the time and copy are constants at the top of `src/data/reminders.ts`.
- **Android:** notifications use the app icon by default. For a proper monochrome status-bar icon, add a drawable (e.g. `ic_stat_hunch`) and set `"LocalNotifications": { "smallIcon": "ic_stat_hunch", "iconColor": "#C4F542" }` under `plugins` in `capacitor.config.json`. Android 13+ shows the permission prompt; delivery may drift by a few minutes in Doze.

On the web there is no reminder card. A browser can't fire a notification at a set time while the site is closed unless a push server sends it, and Hunch has no server.

### Store review prompt (native app)

`src/services/review.ts` calls the OS review sheet (`SKStoreReviewController` on iOS, Play In-App Review on Android) 3 seconds after a **winning** finish. It only asks once the player has finished at least 3 games, at most 3 times in total, and at least 60 days apart. The OS throttles it further and may show nothing, which is normal. There is no "Enjoying Hunch?" pre-question, because both stores forbid filtering who gets asked. The sheet only appears in builds installed from the store or TestFlight / Play internal testing, not in debug builds.

## Performance

Budget: initial JS < 60 KB gz, first load < 150 KB, Lighthouse mobile ≥ 95.

**Achieved (production build, gzip):**

| | Size |
|---|---|
| `index.html` (CSS inlined) | 5.0 KB |
| App JS (Preact + hooks + app) | 14.3 KB |
| Today's puzzle JSON | 0.8 KB |
| **First load total** | **≈ 20 KB** |
| `sw.js` (after load, off the critical path) | 2 KB |

Lighthouse 12 on the mobile preset (simulated slow 4G, 4× CPU throttle) against `npm run preview`: **Performance 100, Accessibility 100, Best Practices 100**. FCP 0.9 s, LCP 1.4 s, TBT 10 ms, CLS 0. Real devices will vary, but there's a lot of headroom.

How it stays small:
- System font stack (`ui-rounded` / SF Pro Rounded on Apple, Roboto/Segoe elsewhere) instead of a webfont. This saves around 25–40 KB and avoids a font swap.
- No images on the critical path: every icon is inline SVG.
- CSS is inlined into the HTML (one fewer render-blocking request).
- Animations use transform/opacity via CSS and the Web Animations API, and are all switched off under `prefers-reduced-motion`.
- Everything for the day (today's puzzle, history, any in-progress game) loads up front, so there are no spinners mid-game.

**Risks to the budget:**
1. **A custom webfont.** A subset variable font is about 25–40 KB woff2. That's still within budget, but it would be the biggest single asset. If you add one, subset it to Latin, preload it and use `font-display: swap`.
2. **Capacitor imports in the web bundle.** Importing `@capacitor/core` and the plugins directly adds roughly 5–8 KB gz. The global-bridge pattern above avoids this, so keep it.
3. **Analytics / crash reporting SDKs.** These are the usual way budgets get blown, often 30–100 KB. Load them after the first interaction, or use a tiny beacon.
4. **Images in questions.** Picture rounds should lazy-load each image *during the previous question*, so the reveal never waits on the network.
5. **Rendering library drift.** Preact is about 5 KB gz. Moving to React would add roughly 40 KB.

**Known v1 trade-offs:**
- With no backend, answers sit in public JSON, and tomorrow's file is prefetched. Anyone who opens devtools can peek. Fixing that needs a server, which is coming anyway with leagues.
- Stats live on the device only (localStorage), so clearing site data resets them.
