# Trading Journal

Een persoonlijk trading journal, gebouwd met **Astro**, **Tailwind CSS v4**, **GSAP** en **Lenis**.
Je trades worden opgeslagen in de `localStorage` van je browser, dus je hebt geen server of database nodig.

## Starten

```bash
npm install
npm run dev      # ontwikkelserver op http://localhost:4321
npm run build    # productieversie in de map dist/
npm run preview  # de build lokaal bekijken
```

Klik onderaan de pagina op **Laad voorbeelddata** om het dashboard meteen gevuld te zien.

## Projectstructuur

```
src/
├── layouts/Layout.astro      Basis-HTML, globale CSS, start smooth scroll
├── pages/index.astro         De pagina: zet alle componenten onder elkaar en start app.js
├── components/
│   ├── Nav.astro             Navigatiebalk
│   ├── Hero.astro            Titel met de intro-animatie
│   ├── Dashboard.astro       Statistieken, equity curve, inzichten
│   ├── StatCard.astro        Eén statistiek-kaart (herbruikbaar)
│   ├── TradeForm.astro       Formulier voor een nieuwe trade
│   └── TradeTable.astro      Tabel, filters, import/export
├── scripts/
│   ├── config.js             Keuzelijsten (instrumenten, setups, fouten) en regels
│   ├── storage.js            Opslaan, laden, verwijderen, import/export
│   ├── stats.js              Rekenwerk: R, P&L, win rate, profit factor, ...
│   ├── animations.js         Alle GSAP- en Lenis-animaties
│   └── app.js                Koppelt alles: data → berekening → pagina → animatie
└── styles/global.css         Tailwind, kleuren (design tokens) en fonts
```

**Hoofdregel van deze opzet:** elk bestand heeft één taak.
`stats.js` weet niets van de pagina, `storage.js` weet niets van animaties.
Wil je later een echte database? Dan vervang je alleen `storage.js`.

## Aanpassen

| Wat | Waar |
|---|---|
| Instrumenten, setups, sessies, fouten | `src/scripts/config.js` |
| Max. trades per dag (overtrading-waarschuwing) | `MAX_TRADES_PER_DAY` in `config.js` |
| Kleuren en fonts | `@theme` in `src/styles/global.css` |
| Snelheid en stijl van animaties | `src/scripts/animations.js` |

## Hoe de berekeningen werken

- **R-multiple:** bij een long is dat `(exit − entry) / (entry − stop)`, bij een short `(entry − exit) / (stop − entry)`.
- **Resultaat (€):** R × je risicobedrag.
- **Win rate:** winst / (winst + verlies). Break-even trades (onder 0.1R) tellen niet mee.
- **Profit factor:** totale winst in R / totaal verlies in R.

## Leerroute door de code (met checkpoints)

1. **`config.js` en `stats.js`.** Lees `calcR` en `calcStats`.
   *Checkpoint:* je kunt zelf een statistiek toevoegen, bijvoorbeeld "gemiddelde winst in R".
2. **`StatCard.astro` en `Dashboard.astro`.** Kijk hoe `data-stat` een kaart koppelt aan een getal.
   *Checkpoint:* je nieuwe statistiek staat als kaart op het dashboard.
3. **`app.js`.** Volg de flow: `initApp` → `render` → `renderStats` / `renderEquity` / `renderTable`.
   *Checkpoint:* je kunt uitleggen wat er gebeurt als je op "Trade opslaan" klikt.
4. **`animations.js`.** Pas de duur of de easing van een animatie aan en kijk wat er verandert.
   *Checkpoint:* je hebt zelf een nieuwe ScrollTrigger-animatie toegevoegd.
5. **Uitbreiden.** Ideeën: een trade bewerken, screenshots per trade, statistieken per sessie, een kalender-heatmap.

## Online zetten

Push het project naar GitHub en koppel de repo aan Netlify, Vercel of Cloudflare Pages.
Gebruik als build command `npm run build` en als output-map `dist`.
