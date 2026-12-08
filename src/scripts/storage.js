// Opslag in localStorage: de trades blijven in je eigen browser staan.
// Later kun je dit bestand vervangen door een echte database (bv. Supabase) zonder de rest te veranderen.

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
    // Opslag niet beschikbaar (bv. privévenster): de app werkt dan alleen in het geheugen.
  }
}

export function addTrade(trade) {
  const trades = loadTrades();
  trades.push({ ...trade, id: crypto.randomUUID() });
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
  if (!Array.isArray(data)) throw new Error('Ongeldig bestand');
  saveTrades(data);
  return data;
}

// Voorbeelddata om het dashboard te testen
export function loadDemoTrades() {
  const demo = [
    ['XAUUSD', 'long', 'London', 'FVG + OTE', 2315.2, 2311.0, 2323.6, 50, true, []],
    ['EURUSD', 'short', 'New York', 'Fractal Model', 1.0862, 1.0874, 1.0838, 50, true, []],
    ['XAUUSD', 'short', 'New York', 'FVG + OTE', 2330.5, 2334.0, 2334.0, 50, false, ['Te vroeg ingestapt']],
    ['XAUUSD', 'long', 'New York', 'FVG + OTE', 2328.0, 2325.0, 2325.0, 50, false, ['Overtrading', 'Geen bevestiging']],
    ['GBPUSD', 'long', 'London', 'Fractal Model', 1.2701, 1.2685, 1.2733, 50, true, []],
    ['MNQ', 'long', 'New York', 'ORB', 18250, 18225, 18300, 50, true, []],
    ['EURUSD', 'long', 'London', 'FVG + OTE', 1.0841, 1.0831, 1.0841, 50, true, []],
    ['XAUUSD', 'short', 'Late NY', 'FVG + OTE', 2340.0, 2344.5, 2331.0, 50, true, []],
    ['GBPUSD', 'short', 'New York', 'Fractal Model', 1.2755, 1.2768, 1.2768, 50, false, ['Stop verschoven']],
    ['XAUUSD', 'long', 'London', 'FVG + OTE', 2318.0, 2314.0, 2326.0, 50, true, []],
  ];
  const today = new Date();
  // Trade 3 en 4 vallen op dezelfde dag als 2, zodat de overtrading-waarschuwing zichtbaar is
  const dayOffsets = [12, 10, 10, 10, 8, 7, 5, 4, 2, 1];
  const trades = demo.map(([instrument, direction, session, setup, entry, stop, exit, risk, followedPlan, mistakes], i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - dayOffsets[i]);
    return {
      id: crypto.randomUUID(),
      date: d.toISOString().slice(0, 10),
      instrument, direction, session, setup, entry, stop, exit, risk, followedPlan, mistakes,
      notes: followedPlan ? 'Volgens plan uitgevoerd.' : 'Niet volgens plan. Zie fouten.',
    };
  });
  saveTrades(trades);
  return trades;
}
