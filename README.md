# Trading Journal

A personal trading journal built with **Astro**, **Tailwind CSS v4**, **GSAP** and **Lenis**.
Trades are stored in your browser's `localStorage`, so no server or database is needed.

## Getting started

```bash
npm install
npm run dev      # dev server at http://localhost:4321
npm run build    # production build in dist/
npm run preview  # preview the build locally
```

Click **Load sample data** at the bottom of the page to see a filled dashboard right away.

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
│   └── TradeTable.astro      Table, filters, import/export
├── scripts/
│   ├── config.js             Option lists (instruments, setups, statuses, mistakes) and rules
│   ├── storage.js            Save, load, update, delete, import/export
│   ├── stats.js              Calculations: R, planned R, P&L, win rate, fill rate, ...
│   ├── animations.js         All GSAP and Lenis animations
│   └── app.js                Ties it together: data → calculation → page → animation
└── styles/global.css         Tailwind, colours (design tokens) and fonts
```

**Main rule of this setup:** every file has one job.
`stats.js` knows nothing about the page, `storage.js` knows nothing about animations.
Want a real database later? Only `storage.js` needs to change.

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
3. **`app.js`.** Follow the flow `initApp` → `render` → `renderStats` / `renderEquity` / `renderTable`, and the `switch` on `data-action` for the row buttons.
   *Checkpoint:* you can explain what happens when you click **Filled** on a pending trade.
4. **`animations.js`.** Change the duration or easing of an animation and see what changes.
   *Checkpoint:* you added a new ScrollTrigger animation yourself.
5. **Extending.** Ideas: edit a trade, "what would have happened" for unfilled orders, screenshots per trade, stats per session, a calendar heatmap.

## Deploying

Push the project to GitHub and connect the repo to Netlify, Vercel or Cloudflare Pages.
Build command: `npm run build`, output directory: `dist`.
