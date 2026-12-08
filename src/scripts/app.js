// De "lijm": leest data uit storage, rekent met stats, zet het op de pagina en start animaties.
import { loadTrades, addTrade, deleteTrade, exportTrades, importTrades, loadDemoTrades } from './storage.js';
import { calcR, calcPnl, calcStats, equitySeries, outcome, sortByDate } from './stats.js';
import { CURRENCY } from './config.js';
import { introAnimation, scrollReveals, countUp, drawLine, staggerRows, pulse, removeRow } from './animations.js';

// ---------- Opmaak-helpers ----------
const money = (v) => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: CURRENCY }).format(v);
const signed = (v, digits = 2) => `${v > 0 ? '+' : ''}${v.toFixed(digits)}`;
const colorFor = (v) => (v > 0 ? 'text-win' : v < 0 ? 'text-loss' : 'text-muted');
const escape = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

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
  };

  document.querySelectorAll('[data-stat]').forEach((el) => {
    const key = el.dataset.stat;
    const value = s[key];
    if (animate) countUp(el, value, formats[key]);
    else el.textContent = formats[key](value);
    // Kleur alleen voor waarden die winst/verlies betekenen
    if (['totalR', 'pnl', 'avgR'].includes(key)) {
      el.classList.remove('text-win', 'text-loss', 'text-muted');
      el.classList.add(colorFor(value));
    }
  });

  $('[data-insight="bestSetup"]').textContent = s.bestSetup ? `${s.bestSetup.name} (${signed(s.bestSetup.r, 1)}R)` : '–';
  $('[data-insight="topMistake"]').textContent = s.topMistake ? `${s.topMistake.name} (${s.topMistake.count}×)` : 'Geen fouten gelogd';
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

  // Waarden schalen naar het SVG-vlak (600 × 220, met wat ruimte boven en onder)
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

// ---------- Tabel ----------
function getFilters() {
  return {
    instrument: $('#filter-instrument').value,
    setup: $('#filter-setup').value,
    outcome: $('#filter-outcome').value,
  };
}

function rowHtml(t) {
  const r = calcR(t);
  const pnl = calcPnl(t);
  const dirClass = t.direction === 'long' ? 'text-win' : 'text-loss';
  const mistakes = (t.mistakes || []).map((m) => `<span class="rounded-full border border-loss/40 px-2 py-0.5 text-[10px] text-loss">${escape(m)}</span>`).join(' ');
  return `
    <tr class="border-b border-line/60 last:border-0 hover:bg-ink/40" data-id="${escape(t.id)}">
      <td class="num px-4 py-3 text-muted">${escape(t.date)}</td>
      <td class="px-4 py-3 font-semibold">${escape(t.instrument)}</td>
      <td class="px-4 py-3 ${dirClass}">${t.direction === 'long' ? 'Long' : 'Short'}</td>
      <td class="px-4 py-3">${escape(t.setup)}${mistakes ? `<div class="mt-1 flex flex-wrap gap-1">${mistakes}</div>` : ''}</td>
      <td class="px-4 py-3 text-muted">${escape(t.session)}</td>
      <td class="num px-4 py-3 text-right font-semibold ${colorFor(r)}">${signed(r)}R</td>
      <td class="num px-4 py-3 text-right ${colorFor(pnl)}">${money(pnl)}</td>
      <td class="px-4 py-3">${t.followedPlan ? '<span class="text-win">✓</span>' : '<span class="text-loss">✕</span>'}</td>
      <td class="px-4 py-3 text-right">
        <button class="text-xs text-muted transition hover:text-loss" data-delete="${escape(t.id)}" aria-label="Verwijder trade">Verwijder</button>
      </td>
    </tr>`;
}

function renderTable(trades, animate) {
  const f = getFilters();
  const visible = sortByDate(trades)
    .reverse() // nieuwste bovenaan
    .filter((t) => (!f.instrument || t.instrument === f.instrument)
      && (!f.setup || t.setup === f.setup)
      && (!f.outcome || outcome(calcR(t)) === f.outcome));

  const tbody = $('#trade-rows');
  tbody.innerHTML = visible.map(rowHtml).join('');
  $('#empty-state').classList.toggle('hidden', trades.length > 0);
  if (animate) staggerRows([...tbody.children]);
}

// ---------- Alles opnieuw tekenen ----------
function render(trades, { animate = true } = {}) {
  renderStats(trades, animate);
  renderEquity(trades, animate);
  renderTable(trades, animate);
}

// ---------- Formulier ----------
function readForm(form) {
  const data = new FormData(form);
  return {
    date: data.get('date'),
    instrument: data.get('instrument'),
    direction: data.get('direction'),
    session: data.get('session'),
    setup: data.get('setup'),
    risk: Number(data.get('risk')),
    entry: Number(data.get('entry')),
    stop: Number(data.get('stop')),
    exit: Number(data.get('exit')),
    followedPlan: data.get('followedPlan') === 'on',
    mistakes: data.getAll('mistakes'),
    notes: data.get('notes'),
  };
}

function updatePreview(form) {
  const t = readForm(form);
  const r = calcR(t);
  const pnl = calcPnl(t);
  const rEl = $('#preview-r');
  rEl.textContent = `${signed(r)}R`;
  rEl.className = `num text-3xl font-semibold ${colorFor(r)}`;
  $('#preview-pnl').textContent = money(pnl);
}

// ---------- Start ----------
export function initApp() {
  let trades = loadTrades();
  render(trades, { animate: false });
  introAnimation();
  scrollReveals();

  // De dashboard-animaties starten pas als je ernaartoe scrollt
  const dashboard = $('#dashboard');
  const io = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      render(trades);
      io.disconnect();
    }
  }, { threshold: 0.2 });
  io.observe(dashboard);

  const form = $('#trade-form');
  form.addEventListener('input', () => updatePreview(form));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    trades = addTrade(readForm(form));
    render(trades);
    pulse(form);
    // Prijzen leegmaken, rest (datum, instrument, setup) laten staan voor de volgende trade
    ['entry', 'stop', 'exit', 'notes'].forEach((n) => (form.elements[n].value = ''));
    form.querySelectorAll('input[name="mistakes"]').forEach((c) => (c.checked = false));
    updatePreview(form);
  });

  // Verwijderen (event delegation: één listener voor alle knoppen)
  $('#trade-rows').addEventListener('click', (e) => {
    const id = e.target.closest('[data-delete]')?.dataset.delete;
    if (!id) return;
    removeRow(e.target.closest('tr'), () => {
      trades = deleteTrade(id);
      render(trades, { animate: false });
    });
  });

  ['#filter-instrument', '#filter-setup', '#filter-outcome'].forEach((sel) =>
    $(sel).addEventListener('change', () => renderTable(trades, true)),
  );

  $('#btn-export').addEventListener('click', exportTrades);
  $('#input-import').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      trades = await importTrades(file);
      render(trades);
    } catch {
      alert('Dit bestand kon niet worden geïmporteerd.');
    }
    e.target.value = '';
  });
  $('#btn-demo').addEventListener('click', () => {
    trades = loadDemoTrades();
    render(trades);
  });
}
