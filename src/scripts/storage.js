// Storage in localStorage: your trades stay in your own browser.
// Later you can swap this file for a real database (e.g. Supabase) without touching the rest.

const KEY = 'trading-journal:v1';

export function loadTrades() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveTrades(trades) {
  try {
    localStorage.setItem(KEY, JSON.stringify(trades));
  } catch {
    // Storage not available (e.g. private window): the app then only works in memory.
  }
}

export function addTrade(trade) {
  const trades = loadTrades();
  trades.push({ ...trade, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
  saveTrades(trades);
  return trades;
}

// Merge changes into one trade, e.g. updateTrade(id, { status: 'closed', exit: 2331.5 })
export function updateTrade(id, changes) {
  const trades = loadTrades().map((t) => (t.id === id ? { ...t, ...changes } : t));
  saveTrades(trades);
  return trades;
}

export function deleteTrade(id) {
  const trades = loadTrades().filter((t) => t.id !== id);
  saveTrades(trades);
  return trades;
}

export function exportTrades() {
  const blob = new Blob([JSON.stringify(loadTrades(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `trading-journal-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importTrades(file) {
  const data = JSON.parse(await file.text());
  if (!Array.isArray(data)) throw new Error('Invalid file');
  saveTrades(data);
  return data;
}

// Sample data to try out the dashboard
export function loadDemoTrades() {
  // [instrument, direction, session, setup, entry, stop, target, exit, status, followedPlan, mistakes, daysAgo]
  const demo = [
    ['XAUUSD', 'long', 'London', 'FVG + OTE', 2315.2, 2311.0, 2323.6, 2323.6, 'closed', true, [], 12],
    ['EURUSD', 'short', 'New York', 'Fractal Model', 1.0862, 1.0874, 1.0838, 1.0838, 'closed', true, [], 10],
    ['XAUUSD', 'short', 'New York', 'FVG + OTE', 2330.5, 2334.0, 2323.5, 2334.0, 'closed', false, ['Entered too early'], 10],
    ['XAUUSD', 'long', 'New York', 'FVG + OTE', 2328.0, 2325.0, 2334.0, 2325.0, 'closed', false, ['Overtrading', 'No confirmation'], 10],
    ['GBPUSD', 'long', 'London', 'Fractal Model', 1.2701, 1.2685, 1.2733, 1.2733, 'closed', true, [], 8],
    ['EURUSD', 'long', 'London', 'FVG + OTE', 1.0820, 1.0810, 1.0840, null, 'unfilled', true, [], 7],
    ['MNQ', 'long', 'New York', 'ORB', 18250, 18225, 18300, 18300, 'closed', true, [], 7],
    ['EURUSD', 'long', 'London', 'FVG + OTE', 1.0841, 1.0831, 1.0861, 1.0841, 'closed', true, [], 5],
    ['XAUUSD', 'short', 'Late NY', 'FVG + OTE', 2340.0, 2344.5, 2331.0, 2331.0, 'closed', true, [], 4],
    ['GBPUSD', 'short', 'New York', 'Fractal Model', 1.2755, 1.2768, 1.2729, 1.2768, 'closed', false, ['Moved stop'], 2],
    ['XAUUSD', 'long', 'London', 'FVG + OTE', 2318.0, 2314.0, 2326.0, 2326.0, 'closed', true, [], 1],
    ['XAUUSD', 'long', 'London', 'FVG + OTE', 2342.0, 2338.5, 2349.0, null, 'open', true, [], 0],
    ['EURUSD', 'short', 'New York', 'Fractal Model', 1.0895, 1.0905, 1.0875, null, 'pending', true, [], 0],
  ];
  const today = new Date();
  const notes = {
    closed: 'Executed according to plan.',
    open: 'Filled at the OTE level, stop below the swing low.',
    pending: 'Limit order at the FVG, waiting for price to come back.',
    unfilled: 'Price never returned to the entry level.',
  };
  const trades = demo.map(([instrument, direction, session, setup, entry, stop, target, exit, status, followedPlan, mistakes, daysAgo]) => {
    const d = new Date(today);
    d.setDate(d.getDate() - daysAgo);
    return {
      id: crypto.randomUUID(),
      date: d.toISOString().slice(0, 10),
      instrument, direction, session, setup, entry, stop, target, exit, status, followedPlan, mistakes,
      risk: 50,
      notes: followedPlan ? notes[status] : 'Not according to plan. See mistakes.',
    };
  });
  saveTrades(trades);
  return trades;
}
