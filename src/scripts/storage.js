// Storage in Supabase: your trades live in a Postgres database, so they are available on every device.
// Every function is async (it talks to the internet) and throws an Error when something goes wrong.
// The rest of the app only uses these functions, so it does not need to know about Supabase.
import { supabase } from './supabase.js';

const TABLE = 'trades';

// Local copy of the trades, so a change does not need a full reload from the database
let cache = [];

// ---------- Mapping between JavaScript (camelCase) and the database (snake_case) ----------
const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

export function fromRow(row) {
  return {
    id: row.id,
    date: row.date,
    status: row.status,
    instrument: row.instrument,
    direction: row.direction,
    session: row.session,
    setup: row.setup,
    entry: num(row.entry),
    stop: num(row.stop),
    target: num(row.target),
    exit: num(row.exit),
    risk: num(row.risk) ?? 0,
    followedPlan: row.followed_plan,
    mistakes: row.mistakes ?? [],
    notes: row.notes ?? '',
    createdAt: row.created_at,
  };
}

// Only the fields that are present are converted, so this also works for partial updates
const FIELD_MAP = {
  id: 'id', date: 'date', status: 'status', instrument: 'instrument', direction: 'direction',
  session: 'session', setup: 'setup', entry: 'entry', stop: 'stop', target: 'target', exit: 'exit',
  risk: 'risk', followedPlan: 'followed_plan', mistakes: 'mistakes', notes: 'notes', createdAt: 'created_at',
};

export function toRow(trade) {
  const row = {};
  for (const [jsKey, dbKey] of Object.entries(FIELD_MAP)) {
    if (trade[jsKey] !== undefined) row[dbKey] = trade[jsKey];
  }
  return row;
}

// Turn a Supabase error into a readable message
function check(error) {
  if (!error) return;
  if (error.code === '23514') throw new Error('The database rejected this trade (check entry, stop and exit).');
  throw new Error(error.message || 'Something went wrong while talking to the database.');
}

// ---------- CRUD ----------
export async function loadTrades() {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .order('date', { ascending: true })
    .order('created_at', { ascending: true });
  check(error);
  cache = data.map(fromRow);
  return [...cache];
}

export async function addTrade(trade) {
  const { id, createdAt, ...fields } = trade; // the database creates id and created_at itself
  const { data, error } = await supabase.from(TABLE).insert(toRow(fields)).select().single();
  check(error);
  cache.push(fromRow(data));
  return [...cache];
}

// Merge changes into one trade, e.g. updateTrade(id, { status: 'closed', exit: 2331.5 })
export async function updateTrade(id, changes) {
  const { data, error } = await supabase.from(TABLE).update(toRow(changes)).eq('id', id).select().single();
  check(error);
  cache = cache.map((t) => (t.id === id ? fromRow(data) : t));
  return [...cache];
}

export async function deleteTrade(id) {
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  check(error);
  cache = cache.filter((t) => t.id !== id);
  return [...cache];
}

// ---------- Backup ----------
export function exportTrades() {
  const blob = new Blob([JSON.stringify(cache, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `trading-journal-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Imports a JSON backup (also the old localStorage export).
// Trades with the same id are updated instead of duplicated, so importing twice is safe.
export async function importTrades(file) {
  const data = JSON.parse(await file.text());
  if (!Array.isArray(data)) throw new Error('This is not a trading journal backup.');

  const rows = data
    .map((t) => ({
      ...t,
      status: t.status ?? 'closed', // trades from before statuses existed
      id: UUID.test(t.id ?? '') ? t.id : crypto.randomUUID(),
      createdAt: undefined,
    }))
    // Skip trades the database would reject anyway
    .filter((t) => t.date && t.entry !== t.stop && !(t.status === 'closed' && (t.exit === null || t.exit === undefined)))
    .map(toRow);

  const skipped = data.length - rows.length;
  if (rows.length) {
    const { error } = await supabase.from(TABLE).upsert(rows, { onConflict: 'id' });
    check(error);
  }
  const trades = await loadTrades();
  return { trades, imported: rows.length, skipped };
}
