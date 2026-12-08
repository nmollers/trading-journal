// Pure calculation functions: no DOM, just data in and numbers out. Easy to test.
import { BREAKEVEN_THRESHOLD, MAX_TRADES_PER_DAY } from './config.js';

// Trades saved before statuses existed have no status: treat them as closed.
export const getStatus = (t) => t.status ?? 'closed';
export const isClosed = (t) => getStatus(t) === 'closed';
export const isFilled = (t) => ['open', 'closed'].includes(getStatus(t));

const hasNumber = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));

// R-multiple of a price relative to entry and stop
function rFor({ direction, entry, stop }, price) {
  const risk = Math.abs(entry - stop);
  if (!risk || !hasNumber(price)) return null;
  const move = direction === 'long' ? price - entry : entry - price;
  return move / risk;
}

// Actual R: only exists once there is an exit price
export const calcR = (t) => rFor(t, t.exit) ?? 0;

// Planned R: based on the take profit, useful for pending and open trades
export const calcPlannedR = (t) => rFor(t, t.target);

// Result in money = R × the amount you risked
export const calcPnl = (t) => calcR(t) * (Number(t.risk) || 0);

export function outcome(r) {
  if (Math.abs(r) < BREAKEVEN_THRESHOLD) return 'be';
  return r > 0 ? 'win' : 'loss';
}

export function sortByDate(trades) {
  return [...trades].sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || '').localeCompare(b.createdAt || ''));
}

export function calcStats(allTrades) {
  // Results are only based on closed trades
  const trades = allTrades.filter(isClosed);
  const rs = trades.map(calcR);
  const wins = rs.filter((r) => outcome(r) === 'win');
  const losses = rs.filter((r) => outcome(r) === 'loss');
  const grossWin = wins.reduce((s, r) => s + r, 0);
  const grossLoss = Math.abs(losses.reduce((s, r) => s + r, 0));
  const totalR = rs.reduce((s, r) => s + r, 0);
  const decided = wins.length + losses.length;

  // Count filled trades per day to detect overtrading
  const perDay = {};
  allTrades.filter(isFilled).forEach((t) => (perDay[t.date] = (perDay[t.date] || 0) + 1));
  const overtradeDays = Object.values(perDay).filter((n) => n > MAX_TRADES_PER_DAY).length;

  // Best setup by total R
  const bySetup = {};
  trades.forEach((t, i) => (bySetup[t.setup] = (bySetup[t.setup] || 0) + rs[i]));
  const bestSetup = Object.entries(bySetup).sort((a, b) => b[1] - a[1])[0];

  // Most common mistake
  const mistakeCount = {};
  trades.forEach((t) => (t.mistakes || []).forEach((m) => (mistakeCount[m] = (mistakeCount[m] || 0) + 1)));
  const topMistake = Object.entries(mistakeCount).sort((a, b) => b[1] - a[1])[0];

  // Fill rate: of all orders that got an answer (filled or not), how many were filled?
  const filled = allTrades.filter(isFilled).length;
  const unfilled = allTrades.filter((t) => getStatus(t) === 'unfilled').length;
  const pending = allTrades.filter((t) => getStatus(t) === 'pending').length;
  const open = allTrades.filter((t) => getStatus(t) === 'open').length;

  return {
    count: trades.length,
    winRate: decided ? (wins.length / decided) * 100 : 0,
    totalR,
    avgR: trades.length ? totalR / trades.length : 0,
    pnl: trades.reduce((s, t) => s + calcPnl(t), 0),
    profitFactor: grossLoss ? grossWin / grossLoss : grossWin ? Infinity : 0,
    planRate: trades.length ? (trades.filter((t) => t.followedPlan).length / trades.length) * 100 : 0,
    overtradeDays,
    fillRate: filled + unfilled ? (filled / (filled + unfilled)) * 100 : 0,
    unfilled,
    pending,
    open,
    active: pending + open,
    bestSetup: bestSetup ? { name: bestSetup[0], r: bestSetup[1] } : null,
    topMistake: topMistake ? { name: topMistake[0], count: topMistake[1] } : null,
  };
}

// Cumulative R per closed trade, for the equity curve
export function equitySeries(trades) {
  let sum = 0;
  return [0, ...sortByDate(trades.filter(isClosed)).map((t) => (sum += calcR(t)))];
}
