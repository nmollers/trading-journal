// The "glue": handles login, reads data from storage, calculates with stats, puts it on the page and starts animations.
import { loadTrades, addTrade, updateTrade, deleteTrade, exportTrades, importTrades } from './storage.js';
import { isConfigured } from './supabase.js';
import { getUser, signIn, signOut, onAuthChange } from './auth.js';
import { calcR, calcPlannedR, calcPnl, calcStats, equitySeries, outcome, sortByDate, getStatus, isClosed } from './stats.js';
import { CURRENCY, LOCALE, STATUSES } from './config.js';
import { introAnimation, scrollReveals, countUp, drawLine, staggerRows, pulse, removeRow, scrollToEl } from './animations.js';

// ---------- Formatting helpers ----------
const money = (v) => new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY }).format(v);
const signed = (v, digits = 2) => `${v > 0 ? '+' : ''}${v.toFixed(digits)}`;
const colorFor = (v) => (v > 0 ? 'text-win' : v < 0 ? 'text-loss' : 'text-muted');
const escape = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// An empty input must become null, not 0 (Number('') === 0 would create a fake exit at price 0)
const toNumber = (v) => (v === null || String(v).trim() === '' ? null : Number(v));

const $ = (sel) => document.querySelector(sel);

// ---------- Dashboard ----------
function renderStats(trades, animate) {
  const s = calcStats(trades);
  const formats = {
    count: (v) => Math.round(v),
    winRate: (v) => `${v.toFixed(0)}%`,
    totalR: (v) => `${signed(v)}R`,
    avgR: (v) => `${signed(v)}R`,
    pnl: (v) => money(v),
    profitFactor: (v) => (Number.isFinite(v) ? v.toFixed(2) : '∞'),
    planRate: (v) => `${v.toFixed(0)}%`,
    overtradeDays: (v) => Math.round(v),
    fillRate: (v) => `${v.toFixed(0)}%`,
    active: (v) => Math.round(v),
  };

  document.querySelectorAll('[data-stat]').forEach((el) => {
    const key = el.dataset.stat;
    const value = s[key];
    if (animate) countUp(el, value, formats[key]);
    else {
      el._countTween?.kill(); // a running count-up would overwrite this value
      el.textContent = formats[key](value);
    }
    // Only colour values that mean profit or loss
    if (['totalR', 'pnl', 'avgR'].includes(key)) {
      el.classList.remove('text-win', 'text-loss', 'text-muted');
      el.classList.add(colorFor(value));
    }
  });

  $('[data-insight="bestSetup"]').textContent = s.bestSetup ? `${s.bestSetup.name} (${signed(s.bestSetup.r, 1)}R)` : '–';
  $('[data-insight="topMistake"]').textContent = s.topMistake ? `${s.topMistake.name} (${s.topMistake.count}×)` : 'No mistakes logged';
  $('#fill-hint').textContent = `${s.unfilled} unfilled order${s.unfilled === 1 ? '' : 's'}`;
  $('#active-hint').textContent = `${s.pending} pending · ${s.open} open`;
  $('#plan-bar').style.width = `${s.planRate}%`;
  $('#overtrade-card').classList.toggle('border-loss', s.overtradeDays > 0);
}

function renderEquity(trades, animate) {
  const series = equitySeries(trades);
  const svg = $('#equity');
  const empty = series.length < 2;
  svg.classList.toggle('hidden', empty);
  $('#equity-empty').classList.toggle('hidden', !empty);
  if (empty) return;

  // Scale values to the SVG area (600 × 220, with some padding top and bottom)
  const W = 600, H = 220, pad = 16;
  const min = Math.min(0, ...series), max = Math.max(0, ...series);
  const range = max - min || 1;
  const x = (i) => (i / (series.length - 1)) * W;
  const y = (v) => H - pad - ((v - min) / range) * (H - pad * 2);

  const points = series.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const line = `M${points.join(' L')}`;
  const last = series[series.length - 1];
  const color = last >= 0 ? 'var(--color-win)' : 'var(--color-loss)';

  const path = $('#equity-line');
  path.setAttribute('d', line);
  path.setAttribute('stroke', color);
  $('#equity-fill').setAttribute('d', `${line} L${W},${H} L0,${H} Z`);
  $('#equity-zero').setAttribute('y1', y(0));
  $('#equity-zero').setAttribute('y2', y(0));
  if (animate) drawLine(path);
}

// ---------- Table ----------
function getFilters() {
  return {
    status: $('#filter-status').value,
    instrument: $('#filter-instrument').value,
    setup: $('#filter-setup').value,
    outcome: $('#filter-outcome').value,
  };
}

const btn = 'rounded-md border border-line px-2.5 py-1 text-xs transition';

// Which buttons a row gets depends on its status
function actionsHtml(t) {
  const id = escape(t.id);
  const edit = `<button class="${btn} hover:border-muted" data-action="edit" data-id="${id}">Edit</button>`;
  const del = `${edit}<button class="${btn} border-transparent text-muted hover:text-loss" data-action="delete" data-id="${id}">Delete</button>`;
  switch (getStatus(t)) {
    case 'pending':
      return `
        <button class="${btn} hover:border-sky-400 hover:text-sky-400" data-action="fill" data-id="${id}">Filled</button>
        <button class="${btn} hover:border-muted" data-action="unfill" data-id="${id}">Not filled</button>
        ${del}`;
    case 'open':
      return `
        <input class="field num !w-24 !py-1 !text-xs" type="number" step="any" placeholder="Exit" data-exit-input="${id}" aria-label="Exit price" />
        <button class="${btn} hover:border-accent hover:text-accent" data-action="close" data-id="${id}">Close</button>
        ${del}`;
    default:
      return del;
  }
}

function rowHtml(t) {
  const status = getStatus(t);
  const closed = status === 'closed';
  const dirClass = t.direction === 'long' ? 'text-win' : 'text-loss';
  const mistakes = (t.mistakes || []).map((m) => `<span class="rounded-full border border-loss/40 px-2 py-0.5 text-[10px] text-loss">${escape(m)}</span>`).join(' ');

  // Closed: actual R and P&L. Otherwise: planned R (if there is a take profit) in grey.
  let rCell, pnlCell;
  if (closed) {
    const r = calcR(t), pnl = calcPnl(t);
    rCell = `<span class="font-semibold ${colorFor(r)}">${signed(r)}R</span>`;
    pnlCell = `<span class="${colorFor(pnl)}">${money(pnl)}</span>`;
  } else {
    const planned = calcPlannedR(t);
    rCell = planned === null ? '<span class="text-muted">–</span>' : `<span class="text-muted" title="Planned R (take profit)">${signed(planned)}R <span class="text-[10px]">plan</span></span>`;
    pnlCell = '<span class="text-muted">–</span>';
  }

  return `
    <tr class="border-b border-line/60 last:border-0 hover:bg-ink/40 ${status === 'unfilled' ? 'opacity-60' : ''}" data-row="${escape(t.id)}">
      <td class="num whitespace-nowrap px-4 py-3 text-muted">${escape(t.date)}</td>
      <td class="px-4 py-3"><span class="rounded-full border px-2 py-0.5 text-[11px] ${STATUSES[status].badge}">${STATUSES[status].label}</span></td>
      <td class="px-4 py-3 font-semibold">${escape(t.instrument)}</td>
      <td class="px-4 py-3 ${dirClass}">${t.direction === 'long' ? 'Long' : 'Short'}</td>
      <td class="px-4 py-3">${escape(t.setup)} <span class="text-xs text-muted">· ${escape(t.session)}</span>${mistakes ? `<div class="mt-1 flex flex-wrap gap-1">${mistakes}</div>` : ''}</td>
      <td class="num whitespace-nowrap px-4 py-3 text-right">${rCell}</td>
      <td class="num whitespace-nowrap px-4 py-3 text-right">${pnlCell}</td>
      <td class="px-4 py-3">${closed ? (t.followedPlan ? '<span class="text-win">✓</span>' : '<span class="text-loss">✕</span>') : '<span class="text-muted">·</span>'}</td>
      <td class="px-4 py-3"><div class="flex items-center justify-end gap-2">${actionsHtml(t)}</div></td>
    </tr>`;
}

// Active trades (pending/open) on top, then newest first
const statusOrder = { open: 0, pending: 1, closed: 2, unfilled: 2 };

function renderTable(trades, animate) {
  const f = getFilters();
  const visible = sortByDate(trades)
    .reverse()
    .sort((a, b) => statusOrder[getStatus(a)] - statusOrder[getStatus(b)])
    .filter((t) => (!f.status || getStatus(t) === f.status)
      && (!f.instrument || t.instrument === f.instrument)
      && (!f.setup || t.setup === f.setup)
      && (!f.outcome || (isClosed(t) && outcome(calcR(t)) === f.outcome)));

  const tbody = $('#trade-rows');
  tbody.innerHTML = visible.map(rowHtml).join('');
  $('#empty-state').classList.toggle('hidden', trades.length > 0);
  $('#no-results').classList.toggle('hidden', trades.length === 0 || visible.length > 0);
  if (animate) staggerRows([...tbody.children]);
}

// ---------- Redraw everything ----------
function render(trades, { animate = true } = {}) {
  renderStats(trades, animate);
  renderEquity(trades, animate);
  renderTable(trades, animate);
}

// ---------- Form ----------
function readForm(form) {
  const data = new FormData(form);
  const status = data.get('status');
  return {
    status,
    date: data.get('date'),
    instrument: data.get('instrument'),
    direction: data.get('direction'),
    session: data.get('session'),
    setup: data.get('setup'),
    risk: toNumber(data.get('risk')) ?? 0,
    entry: toNumber(data.get('entry')),
    stop: toNumber(data.get('stop')),
    target: toNumber(data.get('target')),
    exit: status === 'closed' ? toNumber(data.get('exit')) : null,
    followedPlan: data.get('followedPlan') === 'on',
    mistakes: data.getAll('mistakes'),
    notes: data.get('notes'),
  };
}

// Returns an error message, or null when the trade is valid
function validate(t) {
  if (!t.date) return 'Pick a date.';
  if (t.entry === null || t.stop === null) return 'Entry and stop loss are required.';
  if (t.entry === t.stop) return 'Entry and stop loss cannot be the same price.';
  if (t.status === 'closed' && t.exit === null) return 'A closed trade needs an exit price. Not out yet? Save it as Open.';
  if (t.target !== null) {
    const wrongSide = t.direction === 'long' ? t.target <= t.entry : t.target >= t.entry;
    if (wrongSide) return `Take profit is on the wrong side of the entry for a ${t.direction}.`;
  }
  return null;
}

function showError(message) {
  const el = $('#form-error');
  el.textContent = message ?? '';
  el.classList.toggle('hidden', !message);
  if (message) pulse(el);
}

// Exit field and preview depend on the chosen status
function updateStatusUi(form) {
  const status = new FormData(form).get('status');
  const closed = status === 'closed';
  $('#status-hint').textContent = STATUSES[status].hint;
  const exit = form.elements.exit;
  exit.disabled = !closed;
  if (!closed) exit.value = '';
  $('#exit-field').classList.toggle('opacity-40', !closed);
  $('#exit-optional').textContent = closed ? '(required)' : '(set when you close the trade)';
}

function updatePreview(form) {
  const t = readForm(form);
  const closed = t.status === 'closed';
  const r = closed ? calcR(t) : calcPlannedR(t) ?? 0;
  const pnl = r * t.risk;
  const rEl = $('#preview-r');
  $('#preview-label').textContent = closed ? 'Result' : 'Planned (take profit)';
  rEl.textContent = `${signed(r)}R`;
  rEl.className = `num text-3xl font-semibold ${closed ? colorFor(r) : 'text-muted'}`;
  $('#preview-pnl').textContent = money(pnl);
}

// ---------- Edit mode: the same form is used to change a logged trade ----------
let editingId = null;

function submitLabel() {
  return editingId ? 'Update trade' : 'Save trade';
}

function setEditMode(id) {
  editingId = id;
  const editing = id !== null;
  $('#form-title').textContent = editing ? 'Edit trade' : 'New trade';
  $('#edit-banner').classList.toggle('hidden', !editing);
  $('#btn-cancel-edit').classList.toggle('hidden', !editing);
  $('#trade-form button[type="submit"]').textContent = submitLabel();
  document.querySelectorAll('[data-edit-only]').forEach((el) => el.classList.toggle('hidden', !editing));
  $('#status-options').classList.toggle('grid-cols-3', !editing);
  $('#status-options').classList.toggle('grid-cols-4', editing);
}

// Make sure a <select> can show a value that is no longer in the option list
function setSelect(select, value) {
  if (value && ![...select.options].some((o) => o.value === value)) select.add(new Option(value, value));
  select.value = value ?? '';
}

function fillForm(form, t) {
  const el = form.elements;
  form.querySelector(`input[name="status"][value="${CSS.escape(getStatus(t))}"]`).checked = true;
  form.querySelector(`input[name="direction"][value="${t.direction === 'short' ? 'short' : 'long'}"]`).checked = true;
  el.date.value = t.date ?? '';
  setSelect(el.instrument, t.instrument);
  setSelect(el.session, t.session);
  setSelect(el.setup, t.setup);
  el.risk.value = t.risk ?? '';
  el.entry.value = t.entry ?? '';
  el.stop.value = t.stop ?? '';
  el.target.value = t.target ?? '';
  el.followedPlan.checked = !!t.followedPlan;
  el.notes.value = t.notes ?? '';
  form.querySelectorAll('input[name="mistakes"]').forEach((c) => (c.checked = (t.mistakes || []).includes(c.value)));
  updateStatusUi(form); // clears exit when not closed, so set it afterwards
  el.exit.value = t.exit ?? '';
  updatePreview(form);
}

function clearPrices(form) {
  ['entry', 'stop', 'target', 'exit', 'notes'].forEach((n) => (form.elements[n].value = ''));
  form.querySelectorAll('input[name="mistakes"]').forEach((c) => (c.checked = false));
}

function startEdit(form, id) {
  const t = trades.find((x) => x.id === id);
  if (!t) return;
  setEditMode(id);
  showError(null);
  fillForm(form, t);
  scrollToEl('#new');
  pulse(form);
}

function cancelEdit(form) {
  setEditMode(null);
  showError(null);
  // Back to a fresh "new trade": closed status, today's date
  form.querySelector('input[name="status"][value="closed"]').checked = true;
  form.elements.date.value = new Date().toISOString().slice(0, 10);
  form.elements.followedPlan.checked = true;
  clearPrices(form);
  updateStatusUi(form);
  updatePreview(form);
}

// ---------- Toast (short message at the bottom) ----------
let toastTimer;
function toast(message, type = 'error') {
  const box = $('#toast');
  const text = $('#toast-text');
  text.textContent = message;
  text.classList.toggle('border-loss', type === 'error');
  text.classList.toggle('text-loss', type === 'error');
  text.classList.toggle('border-win', type === 'success');
  box.style.transition = 'opacity 0.3s';
  box.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (box.style.opacity = '0'), 4000);
}

// ---------- Screens: loading, login, config error, app ----------
function showScreen(name) {
  ['auth-loading', 'login', 'config-error', 'app'].forEach((id) => {
    const el = document.getElementById(id);
    const visible = id === name;
    el.classList.toggle('hidden', !visible);
    if (id !== 'app') el.classList.toggle('flex', visible);
  });
}

// ---------- State ----------
let trades = [];
let appBound = false;

// ---------- Start ----------
export async function initApp() {
  if (!isConfigured) return showScreen('config-error');

  bindLogin();
  const user = await getUser().catch(() => null);
  if (user) await startApp(user);
  else showScreen('login');

  // Logged out (also in another tab): start fresh
  onAuthChange((event) => {
    if (event === 'SIGNED_OUT') location.reload();
  });
}

function bindLogin() {
  const form = $('#login-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const error = $('#login-error');
    const data = new FormData(form);
    button.disabled = true;
    error.classList.add('hidden');
    try {
      const user = await signIn(data.get('email'), data.get('password'));
      await startApp(user);
    } catch (err) {
      error.textContent = err.message;
      error.classList.remove('hidden');
      pulse(form);
    } finally {
      button.disabled = false;
    }
  });
}

async function startApp(user) {
  $('#user-email').textContent = user.email ?? '';
  showScreen('app');

  try {
    trades = await loadTrades();
  } catch (err) {
    trades = [];
    toast(`Could not load your trades: ${err.message}`);
  }
  render(trades, { animate: false });

  if (!appBound) {
    bindApp();
    appBound = true;
  }
  introAnimation();
  scrollReveals();

  // Dashboard animations only start once you scroll to it
  const io = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      render(trades);
      io.disconnect();
    }
  }, { threshold: 0.2 });
  io.observe($('#dashboard'));
}

// All event listeners of the journal itself (bound once)
function bindApp() {
  const form = $('#trade-form');
  updateStatusUi(form);
  form.addEventListener('change', (e) => {
    if (e.target.name === 'status') updateStatusUi(form);
  });
  $('#btn-cancel-edit').addEventListener('click', () => cancelEdit(form));
  form.addEventListener('input', () => {
    showError(null);
    updatePreview(form);
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const trade = readForm(form);
    const error = validate(trade);
    if (error) return showError(error);

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = 'Saving…';
    try {
      if (editingId) {
        const id = editingId;
        trades = await updateTrade(id, trade);
        cancelEdit(form);
        render(trades);
        scrollToEl('#trades');
        pulse(document.querySelector(`[data-row="${CSS.escape(id)}"]`));
        toast('Trade updated.', 'success');
      } else {
        trades = await addTrade(trade);
        render(trades);
        pulse(form);
        // Clear prices, keep the rest (date, instrument, setup) for the next trade
        clearPrices(form);
        updatePreview(form);
      }
    } catch (err) {
      showError(`Could not save: ${err.message}`);
    } finally {
      button.disabled = false;
      button.textContent = submitLabel();
    }
  });

  // Row actions (event delegation: one listener for every button in the table)
  const afterUpdate = (id) => {
    render(trades, { animate: false });
    pulse(document.querySelector(`[data-row="${CSS.escape(id)}"]`));
  };

  $('#trade-rows').addEventListener('click', async (e) => {
    const button = e.target.closest('[data-action]');
    if (!button || button.disabled) return;
    const { action, id } = button.dataset;

    if (action === 'edit') return startEdit(form, id);

    // Delete needs a second click within 3 seconds, so you don't lose a trade by accident
    if (action === 'delete' && button.dataset.confirm !== 'yes') {
      button.dataset.confirm = 'yes';
      button.textContent = 'Sure?';
      button.classList.add('!text-loss');
      setTimeout(() => {
        if (!button.isConnected) return;
        button.dataset.confirm = '';
        button.textContent = 'Delete';
        button.classList.remove('!text-loss');
      }, 3000);
      return;
    }

    button.disabled = true;
    try {
      switch (action) {
        case 'fill':
          trades = await updateTrade(id, { status: 'open' });
          afterUpdate(id);
          break;
        case 'unfill':
          trades = await updateTrade(id, { status: 'unfilled' });
          afterUpdate(id);
          break;
        case 'close': {
          const input = document.querySelector(`[data-exit-input="${CSS.escape(id)}"]`);
          const exit = toNumber(input.value);
          if (exit === null) {
            input.classList.add('!border-loss');
            input.focus();
            button.disabled = false;
            return;
          }
          trades = await updateTrade(id, { status: 'closed', exit });
          render(trades); // animate: the equity curve and stats change
          break;
        }
        case 'delete': {
          trades = await deleteTrade(id);
          if (editingId === id) cancelEdit(form);
          removeRow(button.closest('tr'), () => render(trades, { animate: false }));
          break;
        }
      }
    } catch (err) {
      toast(`Could not update trade: ${err.message}`);
      button.disabled = false;
    }
  });

  // Enter in an exit field = click "Close"
  $('#trade-rows').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('[data-exit-input]')) {
      document.querySelector(`[data-action="close"][data-id="${CSS.escape(e.target.dataset.exitInput)}"]`)?.click();
    }
  });

  ['#filter-status', '#filter-instrument', '#filter-setup', '#filter-outcome'].forEach((sel) =>
    $(sel).addEventListener('change', () => renderTable(trades, true)),
  );

  $('#btn-export').addEventListener('click', exportTrades);
  $('#input-import').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const result = await importTrades(file);
      trades = result.trades;
      render(trades);
      const skipped = result.skipped ? `, skipped ${result.skipped} invalid` : '';
      toast(`Imported ${result.imported} trade${result.imported === 1 ? '' : 's'}${skipped}.`, 'success');
    } catch (err) {
      toast(`Import failed: ${err.message}`);
    }
    e.target.value = '';
  });

  $('#btn-logout').addEventListener('click', async () => {
    await signOut();
    location.reload();
  });
}
