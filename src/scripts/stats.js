// Pure rekenfuncties: geen DOM, alleen data erin en getallen eruit. Makkelijk te testen.
import { BREAKEVEN_THRESHOLD, MAX_TRADES_PER_DAY } from './config.js';

// R-multiple: hoeveel keer je risico je hebt gewonnen of verloren.
export function calcR({ direction, entry, stop, exit }) {
  const risk = Math.abs(entry - stop);
  if (!risk || Number.isNaN(risk)) return 0;
  const move = direction === 'long' ? exit - entry : entry - exit;
  return move / risk;
}

// Resultaat in geld = R × het bedrag dat je riskeerde
export function calcPnl(trade) {
  return calcR(trade) * (Number(trade.risk) || 0);
}

export function outcome(r) {
  if (Math.abs(r) < BREAKEVEN_THRESHOLD) return 'be';
  return r > 0 ? 'win' : 'loss';
}

export function sortByDate(trades) {
  return [...trades].sort((a, b) => a.date.localeCompare(b.date));
}

export function calcStats(trades) {
  const rs = trades.map(calcR);
  const wins = rs.filter((r) => outcome(r) === 'win');
  const losses = rs.filter((r) => outcome(r) === 'loss');
  const grossWin = wins.reduce((s, r) => s + r, 0);
  const grossLoss = Math.abs(losses.reduce((s, r) => s + r, 0));
  const totalR = rs.reduce((s, r) => s + r, 0);
  const decided = wins.length + losses.length;

  // Trades per dag tellen om overtrading te vinden
  const perDay = {};
  trades.forEach((t) => (perDay[t.date] = (perDay[t.date] || 0) + 1));
  const overtradeDays = Object.values(perDay).filter((n) => n > MAX_TRADES_PER_DAY).length;

  // Beste setup op basis van totaal R
  const bySetup = {};
  trades.forEach((t, i) => (bySetup[t.setup] = (bySetup[t.setup] || 0) + rs[i]));
  const bestSetup = Object.entries(bySetup).sort((a, b) => b[1] - a[1])[0];

  // Meest gemaakte fout
  const mistakeCount = {};
  trades.forEach((t) => (t.mistakes || []).forEach((m) => (mistakeCount[m] = (mistakeCount[m] || 0) + 1)));
  const topMistake = Object.entries(mistakeCount).sort((a, b) => b[1] - a[1])[0];

  return {
    count: trades.length,
    winRate: decided ? (wins.length / decided) * 100 : 0,
    totalR,
    avgR: trades.length ? totalR / trades.length : 0,
    pnl: trades.reduce((s, t) => s + calcPnl(t), 0),
    profitFactor: grossLoss ? grossWin / grossLoss : grossWin ? Infinity : 0,
    planRate: trades.length ? (trades.filter((t) => t.followedPlan).length / trades.length) * 100 : 0,
    overtradeDays,
    bestSetup: bestSetup ? { name: bestSetup[0], r: bestSetup[1] } : null,
    topMistake: topMistake ? { name: topMistake[0], count: topMistake[1] } : null,
  };
}

// Cumulatieve R per trade, voor de equity curve
export function equitySeries(trades) {
  let sum = 0;
  return [0, ...sortByDate(trades).map((t) => (sum += calcR(t)))];
}
