'use strict';

/* =====================================================================
   Hypothek-Tracker
   - Statische Web-App (GitHub Pages), keine Build-Schritte, keine Abhängigkeiten
   - Datenbank: eine JSON-Datei in einem (privaten) GitHub-Repo, geschrieben über
     die GitHub-Contents-API. Jede Änderung ist ein Commit => lückenlose Historie.
   - Ohne GitHub-Verbindung läuft die App im Demo-Modus (nur localStorage).
   ===================================================================== */

/* ---------- Helfer ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const sum = a => a.reduce((x, y) => x + y, 0);
const chf = n => new Intl.NumberFormat('de-CH', { style: 'currency', currency: 'CHF' }).format(n || 0);
const pct = n => new Intl.NumberFormat('de-CH', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n) + ' %';

const pad = n => String(n).padStart(2, '0');
const today = () => { const n = new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; };
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(Date.parse(s));
const fmtDate = s => (isDate(s) ? s.split('-').reverse().join('.') : '–');
const utc = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const addDays = (iso, n) => new Date(utc(iso) + n * 864e5).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

function parseAmount(v) {
  const s = String(v ?? '').replace(/[’'\s]/g, '').replace(',', '.');
  if (s === '' || isNaN(Number(s))) return NaN;
  return r2(Number(s));
}
function parseRate(v) {
  const s = String(v ?? '').replace(/[%\s]/g, '').replace(',', '.');
  if (s === '' || isNaN(Number(s))) return NaN;
  return Number(s);
}

const COLORS = ['var(--p1)', 'var(--p2)', 'var(--p3)', 'var(--p4)', 'var(--p5)', 'var(--p6)'];
const TYPES = { fest: 'Festhypothek', saron: 'SARON-Hypothek', variabel: 'Variable Hypothek' };
const SOURCES = { pk: 'Pensionskasse', s3a: 'Säule 3a', liquid: 'Liquide Mittel' };

/* ---------- Datenmodell ---------- */
function emptyData() {
  return { schemaVersion: 1, property: { name: 'Unsere Wohnung', purchasePrice: null }, persons: [], equity: [], tranches: [], payments: [] };
}
function normalize(d) {
  d = d && typeof d === 'object' ? d : {};
  d.schemaVersion = 1;
  d.property = Object.assign({ name: 'Unsere Wohnung', purchasePrice: null }, d.property);
  ['persons', 'equity', 'tranches', 'payments'].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
  d.tranches.forEach(t => { if (!Array.isArray(t.rates)) t.rates = []; });
  return d;
}
function demoData() {
  const a = uid(), b = uid(), t1 = uid(), t2 = uid();
  return normalize({
    property: { name: 'Beispiel-Wohnung', purchasePrice: 900000 },
    persons: [{ id: a, name: 'Person A' }, { id: b, name: 'Person B' }],
    equity: [
      { id: uid(), date: '2024-04-01', personId: a, source: 'pk', amount: 100000, note: 'Vorbezug WEF' },
      { id: uid(), date: '2024-04-01', personId: a, source: 'liquid', amount: 80000, note: '' },
      { id: uid(), date: '2024-04-01', personId: b, source: 's3a', amount: 60000, note: '' },
      { id: uid(), date: '2024-04-01', personId: b, source: 'liquid', amount: 160000, note: '' }
    ],
    tranches: [
      { id: t1, name: 'Festhypothek 5 Jahre', type: 'fest', amount: 500000, startDate: '2024-04-01', endDate: '2029-03-31', rates: [{ from: '2024-04-01', rate: 1.85 }], plannedAnnual: 10000, note: 'Beispielbank' },
      { id: t2, name: 'SARON-Hypothek', type: 'saron', amount: 200000, startDate: '2024-04-01', endDate: '2027-03-31', rates: [{ from: '2024-04-01', rate: 1.45 }, { from: '2025-07-01', rate: 1.2 }], plannedAnnual: 5000, note: '' }
    ],
    payments: [
      { id: uid(), date: '2024-12-15', personId: a, trancheId: t1, amount: 5000, note: 'Jahresamortisation', createdAt: '2024-12-15' },
      { id: uid(), date: '2024-12-15', personId: b, trancheId: t1, amount: 3000, note: '', createdAt: '2024-12-15' },
      { id: uid(), date: '2025-06-30', personId: a, trancheId: t2, amount: 4000, note: '', createdAt: '2025-06-30' },
      { id: uid(), date: '2025-12-15', personId: b, trancheId: t1, amount: 6000, note: '', createdAt: '2025-12-15' },
      { id: uid(), date: '2025-12-15', personId: a, trancheId: t1, amount: 4000, note: '', createdAt: '2025-12-15' }
    ]
  });
}

/* ---------- Berechnungen (alle rein, nehmen die Daten als Argument) ---------- */
const trancheActive = (t, date) => t.startDate <= date && (!t.endDate || date <= t.endDate);

function trancheBalance(d, t, date) {
  if (date < t.startDate || (t.endDate && date > t.endDate)) return 0;
  let b = t.amount;
  for (const p of d.payments) if (p.trancheId === t.id && p.date <= date) b -= p.amount;
  return r2(b);
}
const totalBalance = (d, date) => r2(sum(d.tranches.map(t => trancheBalance(d, t, date))));

function rateAt(t, date) {
  const rs = [...t.rates].sort((a, b) => a.from.localeCompare(b.from));
  let r = rs.length ? rs[0].rate : 0;
  for (const x of rs) if (x.from <= date) r = x.rate;
  return r;
}

// Geschätzte Zinskosten (Tagesgenau, Basis 365 Tage) von Starttermin bis upTo
function trancheInterest(d, t, upTo) {
  const end = t.endDate && t.endDate < upTo ? t.endDate : upTo;
  if (end < t.startDate) return 0;
  const pts = new Set([t.startDate]);
  t.rates.forEach(r => { if (r.from > t.startDate && r.from <= end) pts.add(r.from); });
  d.payments.forEach(p => { if (p.trancheId === t.id && p.date > t.startDate && p.date <= end) pts.add(p.date); });
  const s = [...pts].sort();
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const from = s[i];
    const to = i + 1 < s.length ? s[i + 1] : addDays(end, 1);
    let bal = t.amount;
    for (const p of d.payments) if (p.trancheId === t.id && p.date <= from) bal -= p.amount;
    total += bal * (rateAt(t, from) / 100) * (daysBetween(from, to) / 365);
  }
  return r2(total);
}

// Summe der eingebrachten Eigenmittel (optional nur einer Person)
const equityTotal = (d, personId) => r2(sum(d.equity.filter(e => !personId || e.personId === personId).map(e => e.amount)));

const personName = (d, id) => (d.persons.find(p => p.id === id) || { name: '(gelöscht)' }).name;
const personColor = (d, id) => COLORS[Math.max(0, d.persons.findIndex(p => p.id === id)) % COLORS.length];
const trancheName = (d, id) => (d.tranches.find(t => t.id === id) || { name: '(gelöscht)' }).name;

/* ---------- Konfiguration (nur in diesem Browser) ---------- */
const CFG_KEY = 'hyp.cfg';
const DEFAULT_CFG = { mode: 'local', owner: '', repo: '', path: 'data/hypothek.json', branch: '', token: '' };
function loadCfg() {
  try { return Object.assign({}, DEFAULT_CFG, JSON.parse(localStorage.getItem(CFG_KEY) || '{}')); }
  catch { return { ...DEFAULT_CFG }; }
}
function saveCfg(c) { try { localStorage.setItem(CFG_KEY, JSON.stringify(c)); } catch { /* ignorieren */ } }
let cfg = loadCfg();

/* ---------- Speicher: lokal (Demo) ---------- */
const DEMO_KEY = 'hyp.demo';
const LocalStore = {
  label: () => 'Demo-Modus · Daten nur in diesem Browser',
  async load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(DEMO_KEY) || 'null'); } catch { /* leer */ }
    return { data: normalize(d || emptyData()) };
  },
  async commit(msg, fn) {
    const { data } = await this.load();
    fn(data);
    localStorage.setItem(DEMO_KEY, JSON.stringify(data));
    return { data };
  }
};

/* ---------- Speicher: GitHub ---------- */
const b64enc = str => { const b = new TextEncoder().encode(str); let s = ''; b.forEach(x => { s += String.fromCharCode(x); }); return btoa(s); };
const b64dec = str => { const s = atob(str.replace(/\s/g, '')); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return new TextDecoder().decode(b); };

async function ghError(res, what) {
  let m = '';
  try { m = (await res.json()).message || ''; } catch { /* kein JSON */ }
  let text;
  if (res.status === 401) text = 'GitHub lehnt den Token ab (ungültig oder abgelaufen).';
  else if (res.status === 403) text = `Zugriff verweigert. Der Token braucht für dieses Repo die Berechtigung «Contents: Read and write». (${m})`;
  else if (res.status === 404) text = 'Repository nicht gefunden. Name prüfen und sicherstellen, dass der Token Zugriff auf genau dieses Repo hat.';
  else text = `GitHub-Fehler ${res.status}${what ? ' bei ' + what : ''}: ${m}`;
  const e = new Error(text);
  e.status = res.status;
  return e;
}

const GH = {
  label: () => `GitHub · ${cfg.owner}/${cfg.repo}`,
  base: () => `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`,
  fileUrl() { return `${this.base()}/contents/${cfg.path.split('/').map(encodeURIComponent).join('/')}`; },
  headers: () => ({ Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }),

  async fetchFile() {
    const q = cfg.branch ? `?ref=${encodeURIComponent(cfg.branch)}` : '';
    const res = await fetch(this.fileUrl() + q, { headers: this.headers(), cache: 'no-store' });
    if (res.status === 404) {
      // Entweder fehlt die Datei (ok, wird beim ersten Speichern angelegt) oder das Repo ist nicht erreichbar.
      const repo = await fetch(this.base(), { headers: this.headers(), cache: 'no-store' });
      if (!repo.ok) throw await ghError(repo, 'Repo-Zugriff');
      return { data: null, sha: null };
    }
    if (!res.ok) throw await ghError(res, 'Laden');
    const j = await res.json();
    return { data: JSON.parse(b64dec(j.content)), sha: j.sha };
  },
  async load() {
    const f = await this.fetchFile();
    return { data: normalize(f.data || emptyData()), sha: f.sha, missing: !f.data };
  },
  async put(data, sha, msg) {
    const body = { message: msg, content: b64enc(JSON.stringify(data, null, 2) + '\n') };
    if (sha) body.sha = sha;
    if (cfg.branch) body.branch = cfg.branch;
    const res = await fetch(this.fileUrl(), { method: 'PUT', headers: { ...this.headers(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (res.status === 409 || res.status === 422) { const e = new Error('conflict'); e.conflict = true; throw e; }
    if (!res.ok) throw await ghError(res, 'Speichern');
    return res.json();
  },
  // Lädt immer den neusten Stand, wendet die Änderung darauf an und committet.
  // Bei gleichzeitiger Änderung durch eine andere Person wird automatisch wiederholt.
  async commit(msg, fn) {
    for (let i = 0; i < 3; i++) {
      const f = await this.load();
      fn(f.data);
      try {
        const j = await this.put(f.data, f.sha, msg);
        return { data: f.data, sha: j.content.sha };
      } catch (e) {
        if (e.conflict && i < 2) continue;
        if (e.conflict) throw Object.assign(new Error('Die Daten wurden gleichzeitig geändert. Bitte nochmals versuchen.'), { status: 409 });
        throw e;
      }
    }
  }
};

const store = () => (cfg.mode === 'github' ? GH : LocalStore);

/* ---------- App-Zustand ---------- */
const state = { data: null, tab: 'overview', filter: { person: '', year: '' }, status: 'idle', error: null };

function setStatus(kind, text) {
  const el = $('#syncStatus');
  el.className = 'sync' + (kind === 'err' ? ' err' : kind === 'busy' ? ' busy' : '');
  el.textContent = text;
}
const idleStatus = () => setStatus('ok', (cfg.mode === 'github' ? '● ' : '○ ') + store().label());

async function reload() {
  if (cfg.mode === 'github' && (!cfg.owner || !cfg.repo || !cfg.token)) {
    state.data = null; state.error = null; state.tab = 'settings';
    setStatus('err', 'GitHub nicht fertig eingerichtet');
    return render();
  }
  state.error = null; state.status = 'loading';
  setStatus('busy', 'Lade…');
  render();
  try {
    state.data = (await store().load()).data;
    state.status = 'idle';
    idleStatus();
  } catch (e) {
    state.status = 'error'; state.error = e.message;
    setStatus('err', 'Fehler beim Laden');
  }
  render();
}

// Schreibt eine Änderung. Wirft bei Fehlern (damit Dialoge den Fehler anzeigen können).
async function mutate(msg, fn) {
  setStatus('busy', 'Speichere…');
  try {
    const r = await store().commit(msg, fn);
    state.data = r.data;
    idleStatus();
    render();
  } catch (e) {
    // Prüf-Fehler (z. B. «Betrag zu hoch») sind keine Speicherfehler
    if (e.status !== undefined || e instanceof TypeError) setStatus('err', 'Fehler beim Speichern');
    else idleStatus();
    throw e;
  }
}
async function mutateToast(msg, fn, okText) {
  try { await mutate(msg, fn); toast(okText || 'Gespeichert'); }
  catch (e) { toast(e.message, true); }
}

let toastTimer;
function toast(text, err) {
  const el = $('#toast');
  el.textContent = text;
  el.className = 'show' + (err ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, err ? 6000 : 2200);
}

/* ---------- Dialog ---------- */
function openDialog(title, body, onSubmit, submitLabel = 'Speichern') {
  const dlg = $('#dlg');
  dlg.innerHTML = `<form novalidate><h3>${esc(title)}</h3>${body}<div class="form-err" hidden></div>
    <div class="dlg-actions"><button type="button" class="btn" data-act="dlg-cancel">Abbrechen</button><button type="submit" class="btn primary">${esc(submitLabel)}</button></div></form>`;
  const form = dlg.querySelector('form');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const err = form.querySelector('.form-err');
    const btn = form.querySelector('.primary');
    err.hidden = true; btn.disabled = true;
    try { await onSubmit(new FormData(form), form); dlg.close(); }
    catch (ex) { err.textContent = ex.message; err.hidden = false; }
    finally { btn.disabled = false; }
  });
  dlg.showModal();
  const first = form.querySelector('input:not([type=hidden]), select');
  if (first) first.focus();
}

/* ---------- Ansicht: Übersicht ---------- */
function chartSvg(d) {
  const t0 = today();
  const starts = d.tranches.map(t => t.startDate).filter(isDate).sort();
  if (!starts.length || starts[0] > t0) return '';

  const dates = new Set([starts[0], t0]);
  d.tranches.forEach(t => { dates.add(t.startDate); if (t.endDate) dates.add(addDays(t.endDate, 1)); });
  d.payments.forEach(p => dates.add(p.date));
  const hist = [...dates].filter(x => x >= starts[0] && x <= t0).sort().map(x => ({ date: x, v: totalBalance(d, x) }));

  // Prognose aus der geplanten Jahresamortisation der aktuell aktiven Tranchen
  const act = d.tranches.filter(t => trancheActive(t, t0));
  const plans = act.map(t => ({ b: trancheBalance(d, t, t0), m: (Number(t.plannedAnnual) || 0) / 12 }));
  let fc = [];
  if (plans.some(p => p.m > 0)) {
    fc = [{ date: t0, v: hist[hist.length - 1].v }];
    for (let m = 1; m <= 180; m++) {
      plans.forEach(p => { p.b = Math.max(0, p.b - p.m); });
      const v = sum(plans.map(p => p.b));
      fc.push({ date: addMonths(t0, m), v });
      if (v <= 0.005) break;
    }
  }

  const W = 720, H = 270, L = 58, R = 14, T = 14, B = 28;
  const minMs = utc(hist[0].date);
  let maxMs = utc(fc.length ? fc[fc.length - 1].date : t0);
  if (maxMs - minMs < 30 * 864e5) maxMs = minMs + 30 * 864e5;
  const allV = [...hist, ...fc].map(p => p.v);
  const rawMax = Math.max(...allV, 1);
  const mag = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const maxV = Math.ceil(rawMax / (mag / 2)) * (mag / 2);
  const X = date => L + ((utc(date) - minMs) / (maxMs - minMs)) * (W - L - R);
  const Y = v => T + (1 - v / maxV) * (H - T - B);
  const k = v => (v >= 1e6 ? (v / 1e6).toFixed(2).replace(/\.?0+$/, '') + ' Mio' : Math.round(v / 1000) + 'k');

  let grid = '';
  for (let i = 0; i <= 4; i++) {
    const v = (maxV / 4) * i, y = Y(v);
    grid += `<line class="grid-line" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text x="${L - 8}" y="${y + 4}" text-anchor="end">${k(v)}</text>`;
  }
  const y0 = new Date(minMs).getUTCFullYear(), y1 = new Date(maxMs).getUTCFullYear();
  const step = Math.max(1, Math.ceil((y1 - y0 + 1) / 8));
  let xt = '';
  const firstYear = utc(`${y0}-01-01`) >= minMs ? y0 : y0 + 1;
  for (let y = firstYear; y <= y1; y += step) {
    const iso = `${y}-01-01`;
    if (utc(iso) > maxMs) break;
    xt += `<text x="${X(iso)}" y="${H - 8}" text-anchor="middle">${y}</text>`;
  }

  let path = '';
  hist.forEach((p, i) => {
    const x = X(p.date), y = Y(p.v);
    path += i === 0 ? `M${x},${y}` : `L${x},${Y(hist[i - 1].v)}L${x},${y}`;
  });
  const lastX = X(hist[hist.length - 1].date);
  const area = `${path}L${lastX},${Y(0)}L${X(hist[0].date)},${Y(0)}Z`;
  const fcPath = fc.map((p, i) => `${i ? 'L' : 'M'}${X(p.date)},${Y(p.v)}`).join('');
  const cur = hist[hist.length - 1];
  const todayLine = fc.length ? `<line class="today" x1="${X(t0)}" x2="${X(t0)}" y1="${T}" y2="${H - B}"/>` : '';

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf der Restschuld in CHF">
    ${grid}${xt}
    <path class="area" d="${area}"/><path class="line" d="${path}"/>
    ${fc.length ? `<path class="fc" d="${fcPath}"/>` : ''}${todayLine}
    <circle cx="${X(cur.date)}" cy="${Y(cur.v)}" r="4.5" fill="var(--accent)"/>
  </svg>
  <div class="legend"><span>━ Restschuld (effektiv)</span>${fc.length ? '<span>┅ Prognose gemäss geplanter Amortisation</span>' : ''}</div>`;
}

function viewOverview(d) {
  const t0 = today();
  if (!d.persons.length || !d.tranches.length) return viewOnboarding(d);

  const active = d.tranches.filter(t => trancheActive(t, t0));
  const current = totalBalance(d, t0);
  const initial = r2(sum(d.tranches.filter(t => !t.predecessorId && t.startDate <= t0).map(t => t.amount)));
  const paid = r2(sum(d.payments.map(p => p.amount)));
  const prog = initial > 0 ? Math.min(100, (paid / initial) * 100) : 0;
  const yearInterest = r2(sum(active.map(t => trancheBalance(d, t, t0) * rateAt(t, t0) / 100)));
  const interestToDate = r2(sum(d.tranches.map(t => trancheInterest(d, t, t0))));
  const price = Number(d.property.purchasePrice) || 0;
  const wRate = current > 0 ? (yearInterest / current) * 100 : 0;

  // Prognose: schuldenfrei am …
  let freeDate = '';
  const open = active.filter(t => trancheBalance(d, t, t0) > 0);
  if (open.length && open.every(t => Number(t.plannedAnnual) > 0)) {
    const months = Math.max(...open.map(t => Math.ceil(trancheBalance(d, t, t0) / (t.plannedAnnual / 12))));
    freeDate = addMonths(t0, months);
  }

  // Eigenmittel sind die Basis, Amortisationen kommen dazu
  const equity = equityTotal(d);
  const invested = r2(equity + paid);
  const byPerson = d.persons.map(p => {
    const ps = d.payments.filter(x => x.personId === p.id);
    const amort = r2(sum(ps.map(x => x.amount)));
    const eq = equityTotal(d, p.id);
    const total = r2(eq + amort);
    const last = ps.map(x => x.date).sort().pop();
    return { p, eq, amort, total, n: ps.length, last, share: invested > 0 ? (total / invested) * 100 : 0 };
  });
  const eqBySource = Object.entries(SOURCES).map(([k, v]) => [v, r2(sum(d.equity.filter(e => e.source === k).map(e => e.amount)))]).filter(x => x[1] > 0);

  const years = [...new Set(d.payments.map(p => p.date.slice(0, 4)))].sort().reverse();

  const kpi = (label, value, note) => `<div class="card kpi"><div class="label">${label}</div><div class="value">${value}</div>${note ? `<div class="note">${note}</div>` : ''}</div>`;

  return `
  <div class="page-head"><div><h2>${esc(d.property.name)}</h2><p class="sub" style="margin:0">Stand ${fmtDate(t0)}</p></div>
    <button class="btn primary" data-act="add-payment">+ Amortisation erfassen</button></div>
  ${cfg.mode === 'local' ? `<div class="notice info"><b>Demo-Modus:</b> Die Daten liegen nur in diesem Browser. Für die gemeinsame Nutzung unter <a href="#" data-act="goto" data-tab="settings">Einstellungen</a> GitHub verbinden.</div>` : ''}

  <div class="grid kpis">
    ${kpi('Aktuelle Hypothek (Restschuld)', chf(current), `${active.length} aktive Tranche${active.length === 1 ? '' : 'n'}${price ? ` · Belehnung ${pct((current / price) * 100)}` : ''}`)}
    ${kpi('Eigenmittel eingebracht', chf(equity), eqBySource.length ? eqBySource.map(([n, v]) => `${n} ${chf(v)}`).join(' · ') : '<a href="#" data-act="goto" data-tab="equity">Eigenmittel erfassen</a>')}
    ${kpi('Bisher amortisiert', chf(paid), `von ursprünglich ${chf(initial)}`)}
    ${kpi('Zins pro Jahr (aktuell)', chf(yearInterest), `Ø ${pct(wRate)} · ca. ${chf(yearInterest / 12)} pro Monat`)}
    ${kpi('Zinskosten bisher (geschätzt)', chf(interestToDate), 'Tagesgenau auf Basis der erfassten Zinssätze')}
  </div>

  <div class="card section">
    <h3>Amortisationsfortschritt</h3>
    <div class="progress"><span style="width:${prog.toFixed(1)}%"></span></div>
    <div class="hint">${pct(prog)} der ursprünglichen Hypothek amortisiert${freeDate ? ` · bei geplanter Amortisation schuldenfrei ca. ${fmtDate(freeDate).slice(3)}` : ''}</div>
  </div>

  <div class="card section">
    <h3>Restschuld im Zeitverlauf</h3>
    <div class="chart-wrap">${chartSvg(d)}</div>
  </div>

  <div class="grid two">
    <div class="card">
      <h3>Wer hat wie viel eingebracht?</h3>
      <div class="hint" style="margin:-6px 0 8px">Eigenmittel + Amortisation = ${chf(invested)}</div>
      ${invested > 0 ? `<div class="stack">${byPerson.filter(x => x.total > 0).map(x => `<span style="width:${x.share}%;background:${personColor(d, x.p.id)}" title="${esc(x.p.name)}"></span>`).join('')}</div>` : ''}
      ${byPerson.map(x => `<div class="person-row">
        <span class="dot" style="background:${personColor(d, x.p.id)}"></span><span>${esc(x.p.name)} <span class="hint">· ${pct(x.share)}</span></span><span class="amt">${chf(x.total)}</span>
        <span class="meta">Eigenmittel ${chf(x.eq)} + Amortisation ${chf(x.amort)} (${x.n} Zahlung${x.n === 1 ? '' : 'en'}${x.last ? ', zuletzt ' + fmtDate(x.last) : ''})</span></div>`).join('')}
    </div>
    ${years.length ? `<div class="card">
    <h3>Einzahlungen pro Jahr</h3>
    <div class="table-wrap"><table>
      <thead><tr><th>Jahr</th>${d.persons.map(p => `<th class="num">${esc(p.name)}</th>`).join('')}<th class="num">Total</th></tr></thead>
      <tbody>${years.map(y => {
        const row = d.persons.map(p => r2(sum(d.payments.filter(x => x.personId === p.id && x.date.startsWith(y)).map(x => x.amount))));
        return `<tr><td>${y}</td>${row.map(v => `<td class="num">${v ? chf(v) : '–'}</td>`).join('')}<td class="num"><b>${chf(sum(row))}</b></td></tr>`;
      }).join('')}</tbody>
    </table></div>
  </div>` : ''}
  </div>

  <div class="card section">
    <h3>Tranchen</h3>
    <div class="table-wrap"><table>
      <thead><tr><th>Tranche</th><th>Typ</th><th class="num">Zins</th><th>Läuft bis</th><th class="num">Restschuld</th></tr></thead>
      <tbody>${active.map(t => {
        const months = t.endDate ? daysBetween(t0, t.endDate) / 30.44 : null;
        const soon = months !== null && months <= 12;
        return `<tr><td>${esc(t.name)}</td><td>${TYPES[t.type] || ''}</td><td class="num">${pct(rateAt(t, t0))}</td>
          <td>${t.endDate ? fmtDate(t.endDate) : 'unbefristet'} ${soon ? `<span class="badge warn">in ${Math.max(0, Math.ceil(months))} Mt.</span>` : ''}</td>
          <td class="num">${chf(trancheBalance(d, t, t0))}</td></tr>`;
      }).join('') || '<tr><td colspan="5" class="hint">Keine aktive Tranche.</td></tr>'}</tbody>
      <tfoot><tr><td colspan="4">Total</td><td class="num">${chf(current)}</td></tr></tfoot>
    </table></div>
  </div>`;
}

function viewOnboarding(d) {
  const step = (done, text, btn) => `<div class="list-row"><span>${done ? '✅' : '⬜️'} ${text}</span>${done ? '' : btn}</div>`;
  return `<div class="page-head"><div><h2>Willkommen</h2><p class="sub">In wenigen Schritten ist alles bereit.</p></div></div>
  ${cfg.mode === 'local' ? `<div class="notice info"><b>Demo-Modus:</b> Die Daten liegen nur in diesem Browser. Für die gemeinsame Nutzung unter <a href="#" data-act="goto" data-tab="settings">Einstellungen</a> GitHub verbinden.</div>` : ''}
  <div class="card">
    ${step(d.persons.length > 0, 'Personen erfassen (wer zahlt ein?)', '<button class="btn small" data-act="goto" data-tab="settings">Personen erfassen</button>')}
    ${step(d.tranches.length > 0, 'Hypothek bzw. Tranchen anlegen', '<button class="btn small" data-act="add-tranche">Tranche anlegen</button>')}
    ${step(d.equity.length > 0, 'Eigenmittel erfassen (Pensionskasse, Säule 3a, liquide Mittel)', '<button class="btn small" data-act="add-equity">Eigenmittel erfassen</button>')}
    ${step(d.payments.length > 0, 'Erste Amortisation eintragen', '<button class="btn small" data-act="add-payment">Zahlung erfassen</button>')}
    ${cfg.mode === 'local' && !d.persons.length && !d.tranches.length ? '<div class="list-row"><span>Nur ausprobieren?</span><button class="btn small" data-act="load-demo">Beispieldaten laden</button></div>' : ''}
  </div>`;
}

/* ---------- Ansicht: Eigenmittel ---------- */
function viewEquity(d) {
  const total = equityTotal(d);
  const list = [...d.equity].sort((a, b) => a.date.localeCompare(b.date) || personName(d, a.personId).localeCompare(personName(d, b.personId)));
  const cell = (src, pid) => r2(sum(d.equity.filter(e => e.source === src && (!pid || e.personId === pid)).map(e => e.amount)));
  const money = v => (v ? chf(v) : '–');

  return `<div class="page-head"><div><h2>Eigenmittel</h2>
    <p class="sub" style="margin:0">Anfangs eingebrachtes Eigenkapital. Es ist die Basis, auf der die späteren Amortisationen aufbauen.</p></div>
    <button class="btn primary" data-act="add-equity">+ Eigenmittel erfassen</button></div>
  ${list.length ? `
  <div class="card section">
    <h3>Übersicht: Herkunft pro Person</h3>
    <div class="table-wrap"><table>
      <thead><tr><th>Herkunft</th>${d.persons.map(p => `<th class="num">${esc(p.name)}</th>`).join('')}<th class="num">Total</th></tr></thead>
      <tbody>${Object.entries(SOURCES).map(([k, v]) => `<tr><td>${v}</td>${d.persons.map(p => `<td class="num">${money(cell(k, p.id))}</td>`).join('')}<td class="num">${money(cell(k))}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td>${d.persons.map(p => `<td class="num">${chf(equityTotal(d, p.id))}</td>`).join('')}<td class="num">${chf(total)}</td></tr></tfoot>
    </table></div>
    <div class="hint" style="margin-top:8px">${d.persons.map(p => `${esc(p.name)}: ${total > 0 ? pct((equityTotal(d, p.id) / total) * 100) : '–'}`).join(' · ')} der Eigenmittel</div>
  </div>

  <div class="card">
    <h3>Einzelne Einzahlungen</h3>
    <div class="table-wrap"><table>
      <thead><tr><th>Datum</th><th>Person</th><th>Herkunft</th><th class="num">Betrag</th><th>Notiz</th><th></th></tr></thead>
      <tbody>${list.map(e => `<tr>
        <td>${fmtDate(e.date)}</td>
        <td><span class="dot" style="background:${personColor(d, e.personId)}"></span> ${esc(personName(d, e.personId))}</td>
        <td>${esc(SOURCES[e.source] || e.source)}</td>
        <td class="num">${chf(e.amount)}</td>
        <td>${esc(e.note || '')}</td>
        <td class="actions"><button class="btn small ghost" data-act="edit-equity" data-id="${e.id}">Bearbeiten</button><button class="btn small ghost" data-act="del-equity" data-id="${e.id}">Löschen</button></td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="3">Total (${list.length})</td><td class="num">${chf(total)}</td><td colspan="2"></td></tr></tfoot>
    </table></div>
  </div>` : `<div class="card empty">Noch keine Eigenmittel erfasst.<br>Pro Person und Herkunft (Pensionskasse, Säule 3a, liquide Mittel) einen Betrag eintragen.<br><button class="btn primary" data-act="add-equity">Eigenmittel erfassen</button></div>`}`;
}

function equityForm(d, e) {
  const firstStart = d.tranches.map(t => t.startDate).filter(isDate).sort()[0];
  return `
  <div class="row">
    <div class="field"><label for="ePerson">Person</label><select id="ePerson" name="personId">${d.persons.map(p => `<option value="${p.id}" ${e && e.personId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
    <div class="field"><label for="eSrc">Herkunft</label><select id="eSrc" name="source">${Object.entries(SOURCES).map(([k, v]) => `<option value="${k}" ${e && e.source === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
  </div>
  <div class="row">
    <div class="field"><label for="eAmt">Betrag (CHF)</label><input id="eAmt" name="amount" inputmode="decimal" placeholder="z. B. 100000" value="${e ? e.amount : ''}" required></div>
    <div class="field"><label for="eDate">Datum</label><input id="eDate" type="date" name="date" value="${e ? e.date : firstStart || today()}" required></div>
  </div>
  <div class="field"><label for="eNote">Notiz (optional)</label><input id="eNote" name="note" value="${esc(e ? e.note : '')}" maxlength="200"></div>`;
}

function openEquityDialog(id) {
  const d = state.data;
  if (!d.persons.length) { toast('Zuerst unter Einstellungen die Personen erfassen.', true); return; }
  const existing = id ? d.equity.find(e => e.id === id) : null;
  openDialog(existing ? 'Eigenmittel bearbeiten' : 'Eigenmittel erfassen', equityForm(d, existing), async f => {
    const rec = {
      id: existing ? existing.id : uid(), date: f.get('date'), personId: f.get('personId'), source: f.get('source'),
      amount: parseAmount(f.get('amount')), note: String(f.get('note') || '').trim()
    };
    if (!isDate(rec.date)) throw new Error('Bitte ein gültiges Datum angeben.');
    if (!(rec.amount > 0)) throw new Error('Bitte einen Betrag grösser als 0 angeben.');
    if (!SOURCES[rec.source]) throw new Error('Bitte eine Herkunft wählen.');
    await mutate(`${existing ? 'Eigenmittel geändert' : 'Eigenmittel'}: ${personName(d, rec.personId)} ${SOURCES[rec.source]} ${chf(rec.amount)}`, data => {
      if (!data.persons.some(p => p.id === rec.personId)) throw new Error('Person existiert nicht mehr.');
      if (existing) data.equity = data.equity.map(x => (x.id === rec.id ? rec : x));
      else data.equity.push(rec);
    });
    toast('Eigenmittel gespeichert');
  });
}

/* ---------- Ansicht: Zahlungen ---------- */
function viewPayments(d) {
  const years = [...new Set(d.payments.map(p => p.date.slice(0, 4)))].sort().reverse();
  const { person, year } = state.filter;
  const list = d.payments
    .filter(p => (!person || p.personId === person) && (!year || p.date.startsWith(year)))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || ''));
  const total = r2(sum(list.map(p => p.amount)));

  return `<div class="page-head"><div><h2>Zahlungen</h2><p class="sub" style="margin:0">Wer hat wann wie viel amortisiert?</p></div>
    <button class="btn primary" data-act="add-payment">+ Amortisation erfassen</button></div>
  <div class="card">
    <div class="filters">
      <div class="field"><label for="fPerson">Person</label><select id="fPerson" data-filter="person"><option value="">Alle</option>${d.persons.map(p => `<option value="${p.id}" ${person === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
      <div class="field"><label for="fYear">Jahr</label><select id="fYear" data-filter="year"><option value="">Alle</option>${years.map(y => `<option ${year === y ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
    </div>
    ${list.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Datum</th><th>Person</th><th>Tranche</th><th class="num">Betrag</th><th>Notiz</th><th></th></tr></thead>
      <tbody>${list.map(p => `<tr>
        <td>${fmtDate(p.date)}</td>
        <td><span class="dot" style="background:${personColor(d, p.personId)}"></span> ${esc(personName(d, p.personId))}</td>
        <td>${esc(trancheName(d, p.trancheId))}</td>
        <td class="num">${chf(p.amount)}</td>
        <td>${esc(p.note || '')}</td>
        <td class="actions"><button class="btn small ghost" data-act="edit-payment" data-id="${p.id}">Bearbeiten</button><button class="btn small ghost" data-act="del-payment" data-id="${p.id}">Löschen</button></td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="3">Total (${list.length})</td><td class="num">${chf(total)}</td><td colspan="2"></td></tr></tfoot>
    </table></div>` : `<div class="empty">Noch keine Zahlungen${person || year ? ' für diesen Filter' : ''}.${!person && !year ? '<br><button class="btn primary" data-act="add-payment">Erste Amortisation erfassen</button>' : ''}</div>`}
  </div>`;
}

function paymentForm(d, p) {
  const t0 = today();
  const defTr = p ? p.trancheId : (d.tranches.find(t => trancheActive(t, t0)) || d.tranches[0] || {}).id;
  return `
  <div class="row">
    <div class="field"><label for="pDate">Datum</label><input id="pDate" type="date" name="date" value="${p ? p.date : t0}" required></div>
    <div class="field"><label for="pAmt">Betrag (CHF)</label><input id="pAmt" name="amount" inputmode="decimal" placeholder="z. B. 5000" value="${p ? p.amount : ''}" required></div>
  </div>
  <div class="field"><label for="pPerson">Bezahlt von</label><select id="pPerson" name="personId">${d.persons.map(x => `<option value="${x.id}" ${p && p.personId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
  <div class="field"><label for="pTr">Auf Tranche</label><select id="pTr" name="trancheId">${d.tranches.map(t => `<option value="${t.id}" ${t.id === defTr ? 'selected' : ''}>${esc(t.name)}${trancheActive(t, t0) ? '' : ' (nicht aktiv)'}</option>`).join('')}</select></div>
  <div class="field"><label for="pNote">Notiz (optional)</label><input id="pNote" name="note" value="${esc(p ? p.note : '')}" maxlength="200"></div>`;
}

function openPaymentDialog(id) {
  const d = state.data;
  if (!d.persons.length || !d.tranches.length) { toast('Zuerst Personen und mindestens eine Tranche erfassen.', true); return; }
  const existing = id ? d.payments.find(p => p.id === id) : null;
  openDialog(existing ? 'Zahlung bearbeiten' : 'Amortisation erfassen', paymentForm(d, existing), async f => {
    const rec = {
      id: existing ? existing.id : uid(),
      date: f.get('date'), personId: f.get('personId'), trancheId: f.get('trancheId'),
      amount: parseAmount(f.get('amount')), note: String(f.get('note') || '').trim(),
      createdAt: existing ? existing.createdAt : today()
    };
    if (!isDate(rec.date)) throw new Error('Bitte ein gültiges Datum angeben.');
    if (!(rec.amount > 0)) throw new Error('Bitte einen Betrag grösser als 0 angeben.');
    const msg = `${existing ? 'Zahlung geändert' : 'Amortisation'}: ${personName(d, rec.personId)} ${chf(rec.amount)} am ${fmtDate(rec.date)}`;
    await mutate(msg, data => {
      const t = data.tranches.find(x => x.id === rec.trancheId);
      if (!data.persons.some(x => x.id === rec.personId)) throw new Error('Person existiert nicht mehr.');
      if (!t) throw new Error('Tranche existiert nicht mehr.');
      if (!trancheActive(t, rec.date)) throw new Error(`Die Tranche «${t.name}» ist am ${fmtDate(rec.date)} nicht aktiv (${fmtDate(t.startDate)} – ${t.endDate ? fmtDate(t.endDate) : 'offen'}).`);
      const others = sum(data.payments.filter(x => x.trancheId === t.id && x.id !== rec.id).map(x => x.amount));
      if (others + rec.amount > t.amount + 0.005) throw new Error(`Betrag übersteigt die Restschuld der Tranche (max. ${chf(r2(t.amount - others))}).`);
      if (existing) data.payments = data.payments.map(x => (x.id === rec.id ? rec : x));
      else data.payments.push(rec);
    });
    toast('Zahlung gespeichert');
  });
}

/* ---------- Ansicht: Tranchen ---------- */
function viewTranches(d) {
  const t0 = today();
  const rank = t => (trancheActive(t, t0) ? 0 : t.startDate > t0 ? 1 : 2);
  const list = [...d.tranches].sort((a, b) => rank(a) - rank(b) || a.startDate.localeCompare(b.startDate));
  return `<div class="page-head"><div><h2>Tranchen</h2><p class="sub" style="margin:0">Aufteilung der Hypothek mit Zinssatz und Laufzeit</p></div>
    <button class="btn primary" data-act="add-tranche">+ Tranche anlegen</button></div>
  ${list.length ? `<div class="grid">${list.map(t => {
    const st = rank(t);
    const paid = r2(sum(d.payments.filter(p => p.trancheId === t.id).map(p => p.amount)));
    const months = t.endDate && st === 0 ? daysBetween(t0, t.endDate) / 30.44 : null;
    const refRate = rateAt(t, st === 2 ? t.endDate || t0 : st === 1 ? t.startDate : t0);
    const rates = [...t.rates].sort((a, b) => a.from.localeCompare(b.from));
    return `<div class="card tranche">
      <header><div><h3>${esc(t.name)}</h3><span class="hint">${TYPES[t.type] || ''}${t.note ? ' · ' + esc(t.note) : ''}</span></div>
        <span>${st === 0 ? '<span class="badge">Aktiv</span>' : st === 1 ? `<span class="badge off">Startet ${fmtDate(t.startDate)}</span>` : '<span class="badge off">Beendet</span>'}
        ${months !== null && months <= 12 ? `<span class="badge warn">läuft in ${Math.max(0, Math.ceil(months))} Mt. ab</span>` : ''}</span></header>
      <div class="facts">
        <div><span>Ursprünglicher Betrag</span><b>${chf(t.amount)}</b></div>
        <div><span>Restschuld ${st === 0 ? 'heute' : ''}</span><b>${st === 0 ? chf(trancheBalance(d, t, t0)) : st === 1 ? chf(t.amount) : '–'}</b></div>
        <div><span>Amortisiert</span><b>${chf(paid)}</b></div>
        <div><span>Zinssatz${rates.length > 1 ? ' (aktuell)' : ''}</span><b>${pct(refRate)}</b></div>
        <div><span>Laufzeit</span><b>${fmtDate(t.startDate)} – ${t.endDate ? fmtDate(t.endDate) : 'offen'}</b></div>
        <div><span>Geplante Amortisation</span><b>${t.plannedAnnual ? chf(t.plannedAnnual) + ' / Jahr' : '–'}</b></div>
        <div><span>Zinskosten bisher (geschätzt)</span><b>${chf(trancheInterest(d, t, t0))}</b></div>
      </div>
      ${rates.length > 1 ? `<div class="hint">Zinsverlauf: ${rates.map(r => `${pct(r.rate)} ab ${fmtDate(r.from)}`).join(' → ')}</div>` : ''}
      <div class="btns">
        <button class="btn small" data-act="edit-tranche" data-id="${t.id}">Bearbeiten</button>
        <button class="btn small" data-act="renew-tranche" data-id="${t.id}">Anschlusstranche anlegen</button>
        <button class="btn small danger" data-act="del-tranche" data-id="${t.id}">Löschen</button>
      </div>
    </div>`;
  }).join('')}</div>` : '<div class="card empty">Noch keine Tranche erfasst.<br><button class="btn primary" data-act="add-tranche">Erste Tranche anlegen</button></div>'}`;
}

const rateRow = (from = '', rate = '') => `<div class="rate-row">
  <input type="date" name="rateFrom" value="${esc(from)}" aria-label="Gültig ab"><input name="rateVal" inputmode="decimal" placeholder="Zins in %" value="${esc(rate)}" aria-label="Zinssatz in Prozent">
  <button type="button" class="btn small ghost" data-act="del-rate-row" aria-label="Zeile entfernen">✕</button></div>`;

function trancheForm(t) {
  const rs = t ? [...t.rates].sort((a, b) => a.from.localeCompare(b.from)) : [];
  const first = rs[0], changes = rs.slice(1);
  return `
  <div class="field"><label for="tName">Bezeichnung</label><input id="tName" name="name" value="${esc(t ? t.name : '')}" placeholder="z. B. Festhypothek 5 Jahre" maxlength="80" required></div>
  <div class="row">
    <div class="field"><label for="tType">Typ</label><select id="tType" name="type">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${t && t.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="field"><label for="tAmt">Betrag zu Beginn (CHF)</label><input id="tAmt" name="amount" inputmode="decimal" value="${t ? t.amount : ''}" required></div>
  </div>
  <div class="row">
    <div class="field"><label for="tStart">Start</label><input id="tStart" type="date" name="startDate" value="${t ? t.startDate : ''}" required></div>
    <div class="field"><label for="tEnd">Ende (leer = unbefristet)</label><input id="tEnd" type="date" name="endDate" value="${t && t.endDate ? t.endDate : ''}"></div>
  </div>
  <div class="field"><label for="tRate">Zinssatz (% p. a.)</label><input id="tRate" name="rate" inputmode="decimal" value="${first ? first.rate : ''}" placeholder="z. B. 1.85" required></div>
  <div class="field"><label>Spätere Zinsänderungen (z. B. bei SARON / variabel)</label><div id="rateRows">${changes.map(r => rateRow(r.from, r.rate)).join('')}</div>
    <button type="button" class="btn small" data-act="add-rate-row">+ Zinsänderung</button></div>
  <div class="field"><label for="tPlan">Geplante Amortisation pro Jahr (CHF, optional)</label><input id="tPlan" name="plannedAnnual" inputmode="decimal" value="${t && t.plannedAnnual ? t.plannedAnnual : ''}">
    <div class="hint">Wird nur für die Prognose in der Übersicht verwendet.</div></div>
  <div class="field"><label for="tNote">Notiz (Bank, Vertragsnummer …)</label><input id="tNote" name="note" value="${esc(t ? t.note : '')}" maxlength="200"></div>
  <input type="hidden" name="predecessorId" value="${esc(t ? t.predecessorId || '' : '')}">`;
}

function openTrancheDialog(prefill, existingId) {
  const d = state.data;
  const existing = existingId ? d.tranches.find(t => t.id === existingId) : null;
  openDialog(existing ? 'Tranche bearbeiten' : 'Tranche anlegen', trancheForm(existing || prefill), async f => {
    const rec = {
      id: existing ? existing.id : uid(),
      name: String(f.get('name') || '').trim(), type: f.get('type'),
      amount: parseAmount(f.get('amount')), startDate: f.get('startDate'), endDate: f.get('endDate') || null,
      plannedAnnual: f.get('plannedAnnual') ? parseAmount(f.get('plannedAnnual')) : 0,
      note: String(f.get('note') || '').trim(), predecessorId: f.get('predecessorId') || undefined, rates: []
    };
    if (!rec.name) throw new Error('Bitte eine Bezeichnung angeben.');
    if (!(rec.amount > 0)) throw new Error('Bitte einen Betrag grösser als 0 angeben.');
    if (!isDate(rec.startDate)) throw new Error('Bitte ein gültiges Startdatum angeben.');
    if (rec.endDate && (!isDate(rec.endDate) || rec.endDate < rec.startDate)) throw new Error('Das Ende muss nach dem Start liegen.');
    if (Number.isNaN(rec.plannedAnnual) || rec.plannedAnnual < 0) throw new Error('Geplante Amortisation ist ungültig.');
    const r0 = parseRate(f.get('rate'));
    if (Number.isNaN(r0) || r0 < 0) throw new Error('Bitte einen gültigen Zinssatz angeben.');
    rec.rates.push({ from: rec.startDate, rate: r0 });
    const froms = f.getAll('rateFrom'), vals = f.getAll('rateVal');
    for (let i = 0; i < froms.length; i++) {
      if (!froms[i] && !vals[i]) continue;
      const r = parseRate(vals[i]);
      if (!isDate(froms[i]) || Number.isNaN(r) || r < 0) throw new Error('Zinsänderung: bitte Datum und Zinssatz vollständig angeben.');
      if (froms[i] <= rec.startDate) throw new Error('Zinsänderungen müssen nach dem Start der Tranche liegen.');
      rec.rates.push({ from: froms[i], rate: r });
    }
    await mutate(`${existing ? 'Tranche geändert' : 'Tranche angelegt'}: ${rec.name}`, data => {
      const paidOn = sum(data.payments.filter(p => p.trancheId === rec.id).map(p => p.amount));
      if (paidOn > rec.amount + 0.005) throw new Error(`Auf dieser Tranche wurden bereits ${chf(paidOn)} amortisiert – der Betrag kann nicht kleiner sein.`);
      const bad = data.payments.find(p => p.trancheId === rec.id && !trancheActive(rec, p.date));
      if (bad) throw new Error(`Die Zahlung vom ${fmtDate(bad.date)} liegt ausserhalb der neuen Laufzeit.`);
      if (!rec.predecessorId) delete rec.predecessorId;
      if (existing) data.tranches = data.tranches.map(x => (x.id === rec.id ? rec : x));
      else data.tranches.push(rec);
      // Anschlusstranche: Vorgängerin automatisch am Vortag beenden
      const pre = rec.predecessorId && data.tranches.find(x => x.id === rec.predecessorId);
      if (pre && (!pre.endDate || pre.endDate >= rec.startDate)) pre.endDate = addDays(rec.startDate, -1);
    });
    toast('Tranche gespeichert');
  });
}

/* ---------- Ansicht: Einstellungen ---------- */
function viewSettings(d) {
  const gh = cfg.mode === 'github';
  const tokenSet = !!cfg.token;
  return `<div class="page-head"><div><h2>Einstellungen</h2></div></div>

  <div class="card section">
    <h3>Speicherort der Daten</h3>
    <form data-form="conn" novalidate>
      <div class="radio-row">
        <label><input type="radio" name="mode" value="github" ${gh ? 'checked' : ''}> GitHub-Repository (empfohlen)</label>
        <label><input type="radio" name="mode" value="local" ${!gh ? 'checked' : ''}> Demo (nur dieser Browser)</label>
      </div>
      <div id="ghFields" ${gh ? '' : 'hidden'}>
        <div class="row">
          <div class="field"><label for="cOwner">GitHub-Benutzer oder Organisation</label><input id="cOwner" name="owner" value="${esc(cfg.owner)}" autocomplete="off" placeholder="dein-benutzername"></div>
          <div class="field"><label for="cRepo">Daten-Repository (privat!)</label><input id="cRepo" name="repo" value="${esc(cfg.repo)}" autocomplete="off" placeholder="hypothek-daten"></div>
        </div>
        <div class="row">
          <div class="field"><label for="cPath">Datei im Repo</label><input id="cPath" name="path" value="${esc(cfg.path)}" autocomplete="off"></div>
          <div class="field"><label for="cBranch">Branch (leer = Standard-Branch)</label><input id="cBranch" name="branch" value="${esc(cfg.branch)}" autocomplete="off"></div>
        </div>
        <div class="field"><label for="cToken">Personal Access Token (fine-grained)</label>
          <input id="cToken" name="token" type="password" autocomplete="off" placeholder="${tokenSet ? '•••••••• (gespeichert – leer lassen zum Behalten)' : 'github_pat_…'}">
          <div class="hint">Nur Zugriff auf das Daten-Repo, Berechtigung «Contents: Read and write». Der Token wird ausschliesslich in diesem Browser gespeichert.</div></div>
      </div>
      <button class="btn primary" type="submit">Speichern &amp; verbinden</button>
    </form>
  </div>

  ${d ? `
  <div class="card section">
    <h3>Wohnung</h3>
    <form data-form="property" novalidate>
      <div class="row">
        <div class="field"><label for="oName">Bezeichnung</label><input id="oName" name="name" value="${esc(d.property.name)}" maxlength="80"></div>
        <div class="field"><label for="oPrice">Kaufpreis / Verkehrswert (CHF, optional)</label><input id="oPrice" name="purchasePrice" inputmode="decimal" value="${d.property.purchasePrice || ''}"><div class="hint">Für die Anzeige der Belehnung.</div></div>
      </div>
      <button class="btn" type="submit">Speichern</button>
    </form>
  </div>

  <div class="card section">
    <div class="page-head" style="margin-bottom:6px"><h3 style="margin:0">Personen</h3><button class="btn small" data-act="add-person">+ Person</button></div>
    ${d.persons.length ? d.persons.map(p => `<div class="list-row"><span><span class="dot" style="background:${personColor(d, p.id)}"></span> ${esc(p.name)}</span>
      <span class="btns"><button class="btn small ghost" data-act="edit-person" data-id="${p.id}">Umbenennen</button><button class="btn small ghost" data-act="del-person" data-id="${p.id}">Löschen</button></span></div>`).join('') : '<div class="hint">Noch keine Personen erfasst.</div>'}
  </div>

  <div class="card section">
    <h3>Daten</h3>
    <div class="btns">
      <button class="btn" data-act="export-json">Export JSON</button>
      <button class="btn" data-act="export-csv">Zahlungen als CSV</button>
      <button class="btn" data-act="import-json">Import JSON …</button>
      <button class="btn" data-act="reload">Neu laden</button>
    </div>
    <div class="hint" style="margin-top:8px">${cfg.mode === 'github' ? 'Jede Änderung wird als Commit im Daten-Repo gespeichert – die Git-Historie zeigt, wer wann was geändert hat.' : 'Im Demo-Modus gehen die Daten verloren, wenn die Browserdaten gelöscht werden. Exportiere sie vorher.'}</div>
  </div>` : ''}`;
}

function openPersonDialog(id) {
  const existing = id ? state.data.persons.find(p => p.id === id) : null;
  openDialog(existing ? 'Person umbenennen' : 'Person hinzufügen',
    `<div class="field"><label for="nName">Name</label><input id="nName" name="name" value="${esc(existing ? existing.name : '')}" maxlength="60" required></div>`,
    async f => {
      const name = String(f.get('name') || '').trim();
      if (!name) throw new Error('Bitte einen Namen angeben.');
      await mutate(existing ? `Person umbenannt: ${name}` : `Person hinzugefügt: ${name}`, data => {
        if (data.persons.some(p => p.name.toLowerCase() === name.toLowerCase() && p.id !== (existing && existing.id))) throw new Error('Diese Person gibt es bereits.');
        if (existing) data.persons.find(p => p.id === existing.id).name = name;
        else data.persons.push({ id: uid(), name });
      });
    });
}

/* ---------- Render ---------- */
function render() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === state.tab));
  const el = $('#view');
  const d = state.data;
  if (state.status === 'loading' && !d) { el.innerHTML = '<div class="empty">Lade Daten…</div>'; return; }
  if (state.status === 'error') {
    el.innerHTML = `<div class="notice err"><b>Daten konnten nicht geladen werden.</b><br>${esc(state.error)}</div>
      <div class="btns"><button class="btn primary" data-act="reload">Erneut versuchen</button><button class="btn" data-act="goto" data-tab="settings">Einstellungen</button></div>`;
    if (state.tab === 'settings') el.innerHTML += viewSettings(null);
    return;
  }
  if (!d) { el.innerHTML = viewSettings(null); return; }
  const views = { overview: viewOverview, equity: viewEquity, payments: viewPayments, tranches: viewTranches, settings: viewSettings };
  el.innerHTML = views[state.tab](d);
  const title = d.property.name ? `${d.property.name} · Hypothek` : 'Hypothek-Tracker';
  document.title = title;
  $('#appTitle').textContent = 'Hypothek · ' + (d.property.name || 'Tracker');
}

/* ---------- Export / Import ---------- */
function download(name, mime, content) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportCsv(d) {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Datum', 'Art', 'Person', 'Herkunft / Tranche', 'Betrag CHF', 'Notiz'].map(q).join(';')];
  const all = [
    ...d.equity.map(e => ({ date: e.date, row: [fmtDate(e.date), 'Eigenmittel', personName(d, e.personId), SOURCES[e.source] || e.source, e.amount.toFixed(2), e.note || ''] })),
    ...d.payments.map(p => ({ date: p.date, row: [fmtDate(p.date), 'Amortisation', personName(d, p.personId), trancheName(d, p.trancheId), p.amount.toFixed(2), p.note || ''] }))
  ].sort((a, b) => a.date.localeCompare(b.date));
  all.forEach(x => rows.push(x.row.map(q).join(';')));
  download(`amortisation-${today()}.csv`, 'text/csv;charset=utf-8', '﻿' + rows.join('\r\n'));
}
function importJson() {
  const inp = Object.assign(document.createElement('input'), { type: 'file', accept: 'application/json,.json' });
  inp.onchange = async () => {
    const file = inp.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || !Array.isArray(parsed.persons) || !Array.isArray(parsed.tranches) || !Array.isArray(parsed.payments)) throw new Error('Datei hat nicht das erwartete Format.');
      if (!confirm('Alle aktuellen Daten werden durch den Inhalt der Datei ersetzt. Fortfahren?')) return;
      const nd = normalize(parsed);
      await mutateToast('Daten importiert', data => { Object.keys(data).forEach(k => delete data[k]); Object.assign(data, nd); }, 'Import abgeschlossen');
    } catch (e) { toast('Import fehlgeschlagen: ' + e.message, true); }
  };
  inp.click();
}

/* ---------- Ereignisse ---------- */
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]');
  if (!a) return;
  const act = a.dataset.act, id = a.dataset.id, d = state.data;
  if (act === 'goto' || a.matches('#tabs button')) return;
  e.preventDefault();

  switch (act) {
    case 'dlg-cancel': $('#dlg').close(); break;
    case 'add-equity': openEquityDialog(); break;
    case 'edit-equity': openEquityDialog(id); break;
    case 'del-equity': {
      const q = d.equity.find(x => x.id === id);
      if (q && confirm(`Eigenmittel von ${personName(d, q.personId)} (${SOURCES[q.source]}, ${chf(q.amount)}) löschen?`))
        mutateToast(`Eigenmittel gelöscht: ${personName(d, q.personId)} ${SOURCES[q.source]} ${chf(q.amount)}`, data => { data.equity = data.equity.filter(x => x.id !== id); }, 'Eigenmittel gelöscht');
      break;
    }
    case 'add-payment': openPaymentDialog(); break;
    case 'edit-payment': openPaymentDialog(id); break;
    case 'del-payment': {
      const p = d.payments.find(x => x.id === id);
      if (p && confirm(`Zahlung von ${personName(d, p.personId)} (${chf(p.amount)}, ${fmtDate(p.date)}) löschen?`))
        mutateToast(`Zahlung gelöscht: ${personName(d, p.personId)} ${chf(p.amount)} vom ${fmtDate(p.date)}`, data => { data.payments = data.payments.filter(x => x.id !== id); }, 'Zahlung gelöscht');
      break;
    }
    case 'add-tranche': openTrancheDialog(null); break;
    case 'edit-tranche': openTrancheDialog(null, id); break;
    case 'renew-tranche': {
      const t = d.tranches.find(x => x.id === id);
      const start = t.endDate ? addDays(t.endDate, 1) : today();
      openTrancheDialog({
        name: `${t.name} (Anschluss)`, type: t.type, amount: trancheBalance(d, t, t.endDate || today()) || t.amount,
        startDate: start, endDate: null, rates: [{ from: start, rate: rateAt(t, t.endDate || today()) }], plannedAnnual: t.plannedAnnual, note: t.note, predecessorId: t.id
      });
      break;
    }
    case 'del-tranche': {
      const t = d.tranches.find(x => x.id === id);
      if (d.payments.some(p => p.trancheId === id)) { toast('Diese Tranche hat Zahlungen und kann nicht gelöscht werden.', true); break; }
      if (confirm(`Tranche «${t.name}» löschen?`))
        mutateToast(`Tranche gelöscht: ${t.name}`, data => { data.tranches = data.tranches.filter(x => x.id !== id); data.tranches.forEach(x => { if (x.predecessorId === id) delete x.predecessorId; }); }, 'Tranche gelöscht');
      break;
    }
    case 'add-rate-row': $('#rateRows').insertAdjacentHTML('beforeend', rateRow()); break;
    case 'del-rate-row': a.closest('.rate-row').remove(); break;
    case 'add-person': openPersonDialog(); break;
    case 'edit-person': openPersonDialog(id); break;
    case 'del-person': {
      const p = d.persons.find(x => x.id === id);
      if (d.payments.some(x => x.personId === id) || d.equity.some(x => x.personId === id)) { toast('Diese Person hat Zahlungen oder Eigenmittel und kann nicht gelöscht werden.', true); break; }
      if (confirm(`Person «${p.name}» löschen?`)) mutateToast(`Person gelöscht: ${p.name}`, data => { data.persons = data.persons.filter(x => x.id !== id); }, 'Person gelöscht');
      break;
    }
    case 'export-json': download(`hypothek-${today()}.json`, 'application/json', JSON.stringify(d, null, 2)); break;
    case 'export-csv': exportCsv(d); break;
    case 'import-json': importJson(); break;
    case 'reload': reload(); break;
    case 'load-demo': mutateToast('Beispieldaten geladen', data => { const demo = demoData(); Object.keys(data).forEach(k => delete data[k]); Object.assign(data, demo); }, 'Beispieldaten geladen'); break;
  }
});

document.addEventListener('click', e => {
  const a = e.target.closest('[data-act="goto"], #tabs button');
  if (!a) return;
  e.preventDefault();
  state.tab = a.dataset.tab;
  render();
  window.scrollTo(0, 0);
});

document.addEventListener('change', e => {
  const f = e.target.closest('[data-filter]');
  if (f) { state.filter[f.dataset.filter] = f.value; render(); return; }
  if (e.target.name === 'mode') $('#ghFields').hidden = e.target.value !== 'github';
});

document.addEventListener('submit', async e => {
  const form = e.target.closest('[data-form]');
  if (!form) return;
  e.preventDefault();
  const f = new FormData(form);

  if (form.dataset.form === 'property') {
    const raw = String(f.get('purchasePrice') || '').trim();
    const price = raw ? parseAmount(raw) : null;
    if (raw && !(price > 0)) { toast('Kaufpreis ist ungültig.', true); return; }
    mutateToast('Wohnung aktualisiert', data => { data.property.name = String(f.get('name') || '').trim() || 'Unsere Wohnung'; data.property.purchasePrice = price; });
  }

  if (form.dataset.form === 'conn') {
    const mode = f.get('mode');
    const next = { ...cfg, mode };
    if (mode === 'github') {
      next.owner = String(f.get('owner') || '').trim();
      next.repo = String(f.get('repo') || '').trim().replace(/\.git$/, '');
      next.path = String(f.get('path') || '').trim().replace(/^\/+/, '') || 'data/hypothek.json';
      next.branch = String(f.get('branch') || '').trim();
      const tok = String(f.get('token') || '').trim();
      if (tok) next.token = tok;
      if (!next.owner || !next.repo || !next.token) { toast('Benutzer, Repository und Token sind nötig.', true); return; }
    }
    cfg = next;
    saveCfg(cfg);
    state.tab = 'overview';
    await reload();
    if (state.status === 'idle') toast(mode === 'github' ? 'Mit GitHub verbunden.' : 'Demo-Modus aktiv.');
  }
});

/* ---------- Start ---------- */
reload();
