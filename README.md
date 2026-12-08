# Trading Journal

A personal trading journal built with **Astro**, **Tailwind CSS v4**, **GSAP** and **Lenis**.
Trades are stored in a **Supabase** (Postgres) database behind a login, so they are available on every device.

## Getting started

```bash
npm install
cp .env.example .env   # then fill in your Supabase values
npm run dev            # dev server at http://localhost:4321
npm run build          # production build in dist/
npm run preview        # preview the build locally
```

## Supabase setup (one time)

1. **Create a project** on supabase.com (region: EU, Frankfurt).
2. **Create the table and security rules:** SQL Editor → New query → paste `supabase/schema.sql` → Run.
3. **Create your account:** Authentication → Users → Add user → Create new user (email + password, tick *Auto Confirm User*).
4. **Close sign-ups:** Authentication → Sign In / Providers → turn off *Allow new users to sign up*.
5. **Copy your keys** into `.env`:
   - `PUBLIC_SUPABASE_URL`: Project Settings → Data API → Project URL
   - `PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Project Settings → API Keys → publishable key (`sb_publishable_...`)
6. **Vercel:** Project → Settings → Environment Variables → add the same two variables → Deployments → Redeploy.

Never use the **secret** key (`sb_secret_...`) in this project: it bypasses all security rules and everything starting with `PUBLIC_` ends up in the browser.
`.env` is in `.gitignore`, so your keys stay out of git.

### Moving trades from the old localStorage version

1. Open the old version of the site in the browser where your trades are and click **Export**.
2. Deploy this version, log in, click **Import** and pick the JSON file.

Old trades without a status are imported as closed. Importing the same file twice does not create duplicates.

## Security

- **Row Level Security** (see `supabase/schema.sql`): every query only returns rows where `user_id` is the logged-in user. Even with the publishable key, nobody can read your trades without your password.
- **Database constraints** repeat the rules of the form (a closed trade needs an exit, entry ≠ stop), so broken data can't get in even if the JavaScript has a bug.

## Trade lifecycle

You can log a trade the moment you place the order, so missed fills are tracked too.

| Status | Meaning | Counts towards results? |
|---|---|---|
| **Pending** | Order placed, waiting for a fill | No |
| **Open** | Filled, trade is running | No |
| **Closed** | Exited, result is final | Yes (R, win rate, equity curve) |
| **Unfilled** | Never filled or cancelled | No, but it lowers your fill rate |

Flow: `pending → open → closed` or `pending → unfilled`. You can also start a trade directly as Open or Closed.
In the table, pending trades get **Filled** / **Not filled** buttons and open trades get an exit price field with a **Close** button.

- **Planned R** is calculated from the take profit and is shown for pending and open trades.
- **Fill rate** = filled orders / (filled + unfilled orders). Pending orders are left out until they get an answer.
- Trades saved before statuses existed have no `status` field and are treated as closed.

## Project structure

```
src/
├── layouts/Layout.astro      Base HTML, global CSS, starts smooth scroll
├── pages/index.astro         The page: stacks the components and starts app.js
├── components/
│   ├── Nav.astro             Navigation bar
│   ├── Hero.astro            Title with the intro animation
│   ├── Dashboard.astro       Stats, equity curve, insights
│   ├── StatCard.astro        A single stat card (reusable)
│   ├── TradeForm.astro       Form for a new trade
│   ├── TradeTable.astro      Table, filters, import/export
│   ├── Login.astro           Login screen, loading and config-error screens
│   └── Toast.astro           Short messages ("Could not save", "Imported 3 trades")
├── scripts/
│   ├── config.js             Option lists (instruments, setups, statuses, mistakes) and rules
│   ├── supabase.js           The Supabase client (reads the PUBLIC_ env variables)
│   ├── auth.js               Log in, log out, current user
│   ├── storage.js            Load, add, update, delete, import/export (async, Supabase)
│   ├── stats.js              Calculations: R, planned R, P&L, win rate, fill rate, ...
│   ├── animations.js         All GSAP and Lenis animations
│   └── app.js                Ties it together: data → calculation → page → animation
└── styles/global.css         Tailwind, colours (design tokens) and fonts
```

**Main rule of this setup:** every file has one job.
`stats.js` knows nothing about the page, `storage.js` knows nothing about animations.
All database code lives in `storage.js`: it maps between JavaScript (`followedPlan`) and SQL (`followed_plan`) with `toRow` / `fromRow`.

## Customising

| What | Where |
|---|---|
| Instruments, setups, sessions, mistakes, statuses | `src/scripts/config.js` |
| Max trades per day (overtrading warning) | `MAX_TRADES_PER_DAY` in `config.js` |
| Currency and number format | `CURRENCY` and `LOCALE` in `config.js` |
| Colours and fonts | `@theme` in `src/styles/global.css` |
| Speed and style of animations | `src/scripts/animations.js` |

## How the numbers work

- **R-multiple:** long `(exit − entry) / (entry − stop)`, short `(entry − exit) / (stop − entry)`.
- **Planned R:** same formula with the take profit instead of the exit.
- **P&L:** R × your risk amount.
- **Win rate:** wins / (wins + losses). Break-even trades (under 0.1R) are left out.
- **Profit factor:** total winning R / total losing R.
- **Overtrading:** days with more filled trades than `MAX_TRADES_PER_DAY`.

## Learning path through the code (with checkpoints)

1. **`config.js` and `stats.js`.** Read `getStatus`, `calcR` and `calcStats`.
   *Checkpoint:* add a stat of your own, e.g. "average winning R".
2. **`StatCard.astro` and `Dashboard.astro`.** See how `data-stat` links a card to a number.
   *Checkpoint:* your new stat shows up as a card on the dashboard.
3. **`app.js`.** Follow the flow `initApp` → `startApp` → `render` → `renderStats` / `renderEquity` / `renderTable`, and the `switch` on `data-action` for the row buttons. Note the `await` before every storage call and the `try/catch` around it.
   *Checkpoint:* you can explain what happens when you click **Filled** on a pending trade, all the way to the database.
4. **`animations.js`.** Change the duration or easing of an animation and see what changes.
   *Checkpoint:* you added a new ScrollTrigger animation yourself.
5. **Extending.** Ideas: edit a trade, "what would have happened" for unfilled orders, screenshots per trade, stats per session, a calendar heatmap.

## Deploying

Push to GitHub; Vercel builds automatically (build command `npm run build`, output directory `dist`).
Without the two environment variables the site shows a "Supabase is not configured" screen.
