// ============================================================================
// ETS-2G — uygulama kabuğu: sekmeler, seçim, arama, ipucu, durum göstergeleri
// ============================================================================
import { COMPONENTS, NETS, NETINFO, SHEETS, compByRef, NETCLASS } from './design/design.js';
import { LIB } from './design/library.js';
import { buildSchematic } from './design/schematic.js';
import { runChecks } from './design/checks.js';
import { renderInspector } from './ui/inspector.js';

const TABS = [
  { id: 'overview', title: 'Genel Bakış', mod: './ui/overview-view.js' },
  { id: 'schematic', title: 'Şema', mod: './ui/schematic-view.js' },
  { id: 'pcb', title: 'PCB Kart', mod: './ui/pcb-view.js' },
  { id: 'calc', title: 'Hesaplamalar', mod: './ui/calc-view.js' },
  { id: 'sim', title: 'Simülasyon', mod: './ui/sim-view.js' },
  { id: 'checks', title: 'Doğrulama', mod: './ui/checks-view.js' },
  { id: 'bom', title: 'BOM', mod: './ui/bom-view.js' },
  { id: 'report', title: 'Rapor (düzeltmeler)', mod: './ui/report-view.js' },
  { id: 'export', title: 'Dışa Aktar (EasyEDA/KiCad)', mod: './ui/export-view.js' },
];

export const app = {
  design: { COMPONENTS, NETS, NETINFO, SHEETS, compByRef, LIB, NETCLASS },
  sch: buildSchematic(),
  pcb: null,
  checks: null,
  selection: null,
  views: {},
  listeners: new Set(),
  current: null,
  select(sel, origin) {
    this.selection = sel;
    for (const fn of this.listeners) fn(sel, origin);
  },
  onSelect(fn) { this.listeners.add(fn); },
  async goto(tab, sel) { await showTab(tab); if (sel) this.select(sel, 'goto'); },
  renderInspector(el, sel) { renderInspector(el, sel, this); },
  tip(html, ev) {
    const t = document.getElementById('tooltip');
    if (!html) { t.style.display = 'none'; return; }
    t.innerHTML = html; t.style.display = 'block';
    const x = Math.min(ev.clientX + 14, innerWidth - t.offsetWidth - 10), y = Math.min(ev.clientY + 14, innerHeight - t.offsetHeight - 10);
    t.style.left = x + 'px'; t.style.top = y + 'px';
  },
  netColor(n) { return NETCLASS[NETINFO[n]?.cls || 'DIG']?.color || '#4da3ff'; },
  async loadPcb() {
    if (this.pcb) return this.pcb;
    try {
      const r = await fetch('data/pcb.json', { cache: 'no-store' });
      if (r.ok) this.pcb = await r.json();
    } catch { /* yok */ }
    return this.pcb;
  },
  async refreshChecks() {
    let pcbChecks = null;
    if (this.pcb) {
      try { const m = await import('./design/pcb-check.js'); pcbChecks = { checks: m.pcbChecks(this.pcb) }; } catch (e) { console.warn(e); }
    }
    this.checks = runChecks({ pcb: pcbChecks });
    if (this.sch.errors.length) for (const e of this.sch.errors) this.checks.results.push({ cat: 'Şema', id: 'SCH', title: 'Şema bağlantısı', status: 'err', detail: e, refs: [], nets: [] });
    const s = this.checks.results.reduce((a, r) => (a[r.status]++, a), { ok: 0, warn: 0, err: 0, info: 0 });
    this.checks.summary = { ...s, total: this.checks.results.length };
    renderStatus();
    return this.checks;
  },
};
window.app = app;

// ------------------------------------------------------------------ sekmeler
const tabsEl = document.getElementById('tabs'), mainEl = document.getElementById('main');
TABS.forEach((t, i) => {
  const b = document.createElement('button');
  b.innerHTML = `<span class="n">${String(i + 1).padStart(2, '0')}</span>${t.title}`;
  b.dataset.tab = t.id;
  b.onclick = () => showTab(t.id);
  tabsEl.appendChild(b);
});
async function showTab(id) {
  const t = TABS.find((x) => x.id === id) || TABS[0];
  [...tabsEl.children].forEach((b) => b.classList.toggle('active', b.dataset.tab === t.id));
  for (const v of mainEl.children) v.classList.remove('active');
  let el = document.getElementById('view-' + t.id);
  if (!el) {
    el = document.createElement('section');
    el.className = 'view'; el.id = 'view-' + t.id;
    mainEl.appendChild(el);
    el.innerHTML = '<div class="doc"><div class="doc-inner" style="color:var(--muted)">Yükleniyor…</div></div>';
    try {
      const m = await import(t.mod);
      el.innerHTML = '';
      app.views[t.id] = m.default;
      await m.default.mount(el, app);
    } catch (e) {
      console.error(e);
      el.innerHTML = `<div class="doc"><div class="doc-inner"><div class="note err">Görünüm yüklenemedi: ${e.message}</div><pre class="calc">${(e.stack || '').replace(/</g, '&lt;')}</pre></div></div>`;
    }
  }
  el.classList.add('active');
  app.current = t.id;
  app.views[t.id]?.onShow?.();
  if (location.hash !== '#' + t.id) history.replaceState(null, '', '#' + t.id);
}

// ------------------------------------------------------------------ durum göstergeleri
function renderStatus() {
  const el = document.getElementById('statusPills');
  const s = app.checks?.summary;
  if (!s) { el.innerHTML = ''; return; }
  const errState = s.err ? 'err' : s.warn ? 'warn' : 'ok';
  const pcbN = app.checks.results.filter((r) => r.cat.startsWith('PCB'));
  const pcbE = pcbN.filter((r) => r.status === 'err').length, pcbW = pcbN.filter((r) => r.status === 'warn').length;
  el.innerHTML = `
    <span class="pill ${errState}" data-go="checks"><span class="dot"></span>Doğrulama <b>${s.ok}✓ ${s.warn}! ${s.err}✗</b></span>
    <span class="pill ${pcbN.length ? (pcbE ? 'err' : pcbW ? 'warn' : 'ok') : ''}" data-go="pcb"><span class="dot"></span>PCB DRC <b>${pcbN.length ? `${pcbE} hata` : '—'}</b></span>
    <span class="pill" data-go="bom"><span class="dot" style="background:var(--accent)"></span><b>${COMPONENTS.length}</b> parça · <b>${NETS.size}</b> net</span>`;
  el.querySelectorAll('[data-go]').forEach((p) => (p.onclick = () => showTab(p.dataset.go)));
}

// ------------------------------------------------------------------ arama
const sIn = document.getElementById('search'), sRes = document.getElementById('searchResults');
sIn.addEventListener('input', () => {
  const q = sIn.value.trim().toLowerCase();
  if (!q) { sRes.style.display = 'none'; return; }
  const items = [];
  for (const c of COMPONENTS) {
    const hay = `${c.ref} ${c.value} ${c.mpn || ''} ${c.desc || ''}`.toLowerCase();
    if (hay.includes(q)) items.push({ t: 'comp', id: c.ref, html: `<b>${c.ref}</b> ${c.value} <small>— ${(c.desc || '').slice(0, 60)}</small>` });
  }
  for (const [n, net] of NETS) if (n.toLowerCase().includes(q) || (NETINFO[n]?.desc || '').toLowerCase().includes(q))
    items.push({ t: 'net', id: n, html: `<span style="color:${app.netColor(n)}">● </span><b>${n}</b> <small>— net, ${net.nodes.length} bağlantı</small>` });
  sRes.innerHTML = items.slice(0, 40).map((i, k) => `<div data-k="${k}">${i.html}</div>`).join('') || '<div><small>Sonuç yok</small></div>';
  sRes.style.display = 'block';
  sRes.querySelectorAll('[data-k]').forEach((d) => (d.onclick = () => {
    const it = items[+d.dataset.k];
    sRes.style.display = 'none'; sIn.value = '';
    const tab = ['schematic', 'pcb'].includes(app.current) ? app.current : 'schematic';
    app.goto(tab, { type: it.t, id: it.id });
  }));
});
document.addEventListener('click', (e) => { if (!e.target.closest('.search-wrap')) sRes.style.display = 'none'; });
window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id && id !== app.current) showTab(id); });
document.addEventListener('keydown', (e) => { if (e.key === '/' && document.activeElement !== sIn) { e.preventDefault(); sIn.focus(); } if (e.key === 'Escape') { app.select(null); sIn.blur(); } });

// ------------------------------------------------------------------ başlat
(async () => {
  await app.loadPcb();
  await app.refreshChecks();
  await showTab((location.hash || '#overview').slice(1));
})();
