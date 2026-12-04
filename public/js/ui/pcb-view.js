// ============================================================================
// Etkileşimli PCB görüntüleyici (Canvas 2D) — KiCad'den dışa aktarılan gerçek kart verisi
// ============================================================================
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');

const THEMES = {
  tech: { bg: '#070a0e', board: '#0c1412', edge: '#e8d36a', fZone: 'rgba(204,120,48,0.30)', bZone: 'rgba(58,123,217,0.26)', fCu: '#d9893a', bCu: '#3a7bd9', pad: '#e3b35a', padB: '#5b95e6', silk: '#e9eef3', via: '#c8d0d8', hole: '#05070a', crt: '#ff4dd2' },
  real: { bg: '#05080a', board: '#0f3b23', edge: '#d8c06a', fZone: 'rgba(40,150,80,0.55)', bZone: 'rgba(10,50,25,0.0)', fCu: '#2e9b5c', bCu: 'rgba(25,90,50,0.0)', pad: '#d8dde2', padB: '#c9ced3', silk: '#f4f4f0', via: '#c0c6cc', hole: '#03140a', crt: '#ff4dd2' },
};

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function padPath(ctx, p, grow = 0) {
  const w = p.w + 2 * grow, h = p.h + 2 * grow;
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-(p.rot || 0) * Math.PI / 180);
  if (p.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, w / 2, 0, Math.PI * 2); }
  else if (p.shape === 'oval') roundRect(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) / 2);
  else if (p.shape === 'roundrect') roundRect(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) * (p.rr || 0.25));
  else { ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); }
  ctx.restore();
}
// pedin eksen hizalı kutusu (dönüş dahil)
function padBox(p) {
  const a = ((p.rot || 0) % 180 + 180) % 180;
  const sw = Math.abs(a - 90) < 1 ? p.h : p.w, sh = Math.abs(a - 90) < 1 ? p.w : p.h;
  return { x1: p.x - sw / 2, y1: p.y - sh / 2, x2: p.x + sw / 2, y2: p.y + sh / 2 };
}
function pipPoly(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function segDist(px, py, a, b) {
  const vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy;
  let t = L ? ((px - a[0]) * vx + (py - a[1]) * vy) / L : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (a[0] + t * vx), py - (a[1] + t * vy));
}

const view = {
  mount(el, app) {
    this.app = app;
    this.theme = 'tech';
    this.layers = { F: true, B: true, zones: true, silk: true, crt: false, rats: true, refs: true, vias: true, fab: false };
    this.flip = false;
    el.innerHTML = `<div class="workspace">
      <aside class="side" id="pcbSide"></aside>
      <div class="canvas-wrap" id="pcbWrap">
        <div class="canvas-tools">
          <button class="tbtn" data-act="fit">⤢ Sığdır</button>
          <button class="tbtn" data-act="flip">⇋ Alttan bak</button>
          <button class="tbtn" data-act="theme">◐ Gerçekçi</button>
          <button class="tbtn" data-act="zin">＋</button><button class="tbtn" data-act="zout">－</button>
          <span id="pcbStage" class="tbtn" style="cursor:default;border-color:transparent;background:transparent;color:var(--muted)"></span>
        </div>
        <canvas id="pcbCanvas"></canvas>
        <div class="coord" id="pcbCoord"></div>
        <div class="canvas-hint">Tıkla: seç · Sürükle: kaydır · Tekerlek: yakınlaştır · Çift tık: sığdır</div>
      </div>
      <aside class="inspector" id="pcbInsp"></aside></div>`;
    this.cv = el.querySelector('#pcbCanvas');
    this.insp = el.querySelector('#pcbInsp');
    this.ctx = this.cv.getContext('2d');
    this.load();
    el.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => {
      const a = b.dataset.act;
      if (a === 'fit') this.fit();
      if (a === 'flip') { this.flip = !this.flip; b.classList.toggle('on', this.flip); this.draw(); }
      if (a === 'theme') { this.theme = this.theme === 'tech' ? 'real' : 'tech'; b.classList.toggle('on', this.theme === 'real'); this.draw(); }
      if (a === 'zin') this.zoomAt(0.7); if (a === 'zout') this.zoomAt(1.4);
    }));
    app.onSelect((sel) => { app.renderInspector(this.insp, sel); this.draw(); this.syncSide(sel); });
  },
  async load() {
    const app = this.app;
    const pcb = await app.loadPcb();
    if (!pcb) { this.insp.innerHTML = '<div class="empty">PCB verisi yok — <code>npm run pcb</code> çalıştırın.</div>'; return; }
    this.pcb = pcb;
    this.byRef = Object.fromEntries(pcb.comps.map((c) => [c.ref, c]));
    this.padsByNet = {};
    for (const p of pcb.pads) if (p.net) (this.padsByNet[p.net] ||= []).push(p);
    document.querySelector('#pcbStage').textContent = `Aşama: ${pcb.stage || '?'} · ${pcb.comps.length} parça · ${pcb.tracks.length} iz · ${pcb.vias.length} via`;
    this.computeRats();
    this.buildSide();
    this.setupInput();
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(this.cv);
    app.renderInspector(this.insp, app.selection);
  },
  // ------------------------------------------------------------- ratsnest (bağlanmamış ped kümeleri arası MST)
  computeRats() {
    const pcb = this.pcb, rats = [];
    const eps = 0.02;
    for (const [net, pads] of Object.entries(this.padsByNet)) {
      if (net === 'GND' && (pcb.zones || []).some((z) => z.net === 'GND' && z.fill.length)) continue;
      // bağlılık: iz + via + ped + aynı-net bakır dökümü temasları ile birleşim (KiCad bağlantı modeliyle uyumlu)
      const items = [];
      pads.forEach((p) => items.push({ t: 'p', p }));
      pcb.tracks.filter((t) => t.net === net).forEach((t) => items.push({ t: 't', tr: t }));
      pcb.vias.filter((v) => v.net === net).forEach((v) => items.push({ t: 'v', v }));
      (pcb.zones || []).filter((z) => z.net === net && z.fill.length).forEach((z) => items.push({ t: 'z', z }));
      const par = items.map((_, i) => i);
      const f = (i) => (par[i] === i ? i : (par[i] = f(par[i])));
      const pw = (p) => p.bw ?? p.w, ph = (p) => p.bh ?? p.h;
      const inPad = (p, x, y, m = eps) => Math.abs(x - p.x) <= pw(p) / 2 + m && Math.abs(y - p.y) <= ph(p) / 2 + m;
      const inZone = (z, x, y) => z.fill.some((q) => pipPoly(q.o, x, y) && !q.h.some((h) => pipPoly(h, x, y)));
      const touch = (a, b) => {
        if (a.t === 'z' || b.t === 'z') {
          const z = a.t === 'z' ? a.z : b.z, o = a.t === 'z' ? b : a;
          if (o.t === 'z') return false;
          if (o.t === 'v') return inZone(z, o.v.x, o.v.y);
          if (o.t === 'p') return o.p.layers.includes(z.l) && inZone(z, o.p.x, o.p.y);
          return o.tr.l === z.l && (inZone(z, o.tr.a[0], o.tr.a[1]) || inZone(z, o.tr.b[0], o.tr.b[1]));
        }
        if (a.t === 't' && b.t === 't') {
          if (a.tr.l !== b.tr.l) return false;
          const r = (a.tr.w + b.tr.w) / 2 * 0.5 + eps;
          return [a.tr.a, a.tr.b].some((q) => segDist(q[0], q[1], b.tr.a, b.tr.b) < r) || [b.tr.a, b.tr.b].some((q) => segDist(q[0], q[1], a.tr.a, a.tr.b) < r);
        }
        if (a.t === 't' || b.t === 't') {
          const t = a.t === 't' ? a : b, o = a.t === 't' ? b : a;
          if (o.t === 'v') return segDist(o.v.x, o.v.y, t.tr.a, t.tr.b) < o.v.d / 2 + t.tr.w / 4;
          if (!o.p.layers.includes(t.tr.l)) return false;
          return inPad(o.p, t.tr.a[0], t.tr.a[1], t.tr.w / 4) || inPad(o.p, t.tr.b[0], t.tr.b[1], t.tr.w / 4) || segDist(o.p.x, o.p.y, t.tr.a, t.tr.b) < Math.min(pw(o.p), ph(o.p)) / 2;
        }
        if (a.t === 'v' && b.t === 'v') return Math.hypot(a.v.x - b.v.x, a.v.y - b.v.y) < eps;
        const v = a.t === 'v' ? a.v : b.t === 'v' ? b.v : null, pp = a.t === 'p' ? a.p : b.p;
        if (v) return inPad(pp, v.x, v.y);
        return false;
      };
      for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) if (touch(items[i], items[j])) par[f(i)] = f(j);
      const groups = {};
      items.forEach((it, i) => { if (it.t === 'p') (groups[f(i)] ||= []).push(it.p); });
      const G = Object.values(groups);
      if (G.length < 2) continue;
      // Prim MST küme merkezleri arası en yakın pedler
      const inT = [0];
      while (inT.length < G.length) {
        let best = null;
        for (const i of inT) for (let j = 0; j < G.length; j++) if (!inT.includes(j)) for (const a of G[i]) for (const b of G[j]) {
          const d = Math.hypot(a.x - b.x, a.y - b.y); if (!best || d < best.d) best = { d, a, b, j };
        }
        inT.push(best.j); rats.push({ net, a: [best.a.x, best.a.y], b: [best.b.x, best.b.y] });
      }
    }
    this.rats = rats;
  },
  buildSide() {
    const pcb = this.pcb, side = document.querySelector('#pcbSide');
    const L = [['F', 'Üst bakır (F.Cu)', '#d9893a'], ['B', 'Alt bakır (B.Cu)', '#3a7bd9'], ['zones', 'Bakır dökümü (GND)', '#ffffff55'], ['vias', 'Vialar', '#c8d0d8'], ['silk', 'Serigrafi', '#e9eef3'], ['refs', 'Referans etiketleri', '#ffd479'], ['rats', 'Ratsnest (bağlanmamış)', '#ff5aa0'], ['crt', 'Courtyard', '#ff4dd2'], ['fab', 'Gövde (Fab)', '#7d8a99']];
    const stats = pcb.stats || {};
    side.innerHTML = `<h3>Katmanlar</h3>${L.map(([k, n, c]) => `<label class="navitem"><input type="checkbox" data-layer="${k}" ${this.layers[k] ? 'checked' : ''}><span class="sw" style="background:${c}"></span>${n}</label>`).join('')}
      <h3>Kart</h3><div class="kv" style="font-size:12px;padding:0 6px">
        <div>Boyut</div><div>${pcb.board.w} × ${pcb.board.h} mm</div><div>Katman</div><div>2 (FR-4, 1.6 mm)</div>
        <div>Parça</div><div>${pcb.comps.length}</div><div>İz</div><div>${pcb.tracks.length}</div><div>Via</div><div>${pcb.vias.length}</div>
        <div>Bağlanmamış</div><div style="color:${this.rats.length ? 'var(--warn)' : 'var(--ok)'}">${this.rats.length}</div>
        ${stats.drc ? `<div>KiCad DRC</div><div style="color:${stats.drc.err ? 'var(--err)' : 'var(--ok)'}">${stats.drc.err} hata · ${stats.drc.warn} uyarı</div>` : ''}
      </div>
      <h3>Bileşenler</h3><input id="pcbFilter" placeholder="Filtre…" style="width:100%;margin-bottom:6px">
      <div id="pcbCompList"></div>`;
    side.querySelectorAll('[data-layer]').forEach((c) => (c.onchange = () => { this.layers[c.dataset.layer] = c.checked; this.draw(); }));
    const list = side.querySelector('#pcbCompList');
    const render = (q = '') => {
      list.innerHTML = pcb.comps.filter((c) => !q || (c.ref + ' ' + c.value).toLowerCase().includes(q)).sort((a, b) => a.ref.localeCompare(b.ref, 'tr', { numeric: true }))
        .map((c) => `<div class="navitem" data-ref="${c.ref}"><b style="color:#ffd479;width:42px;display:inline-block">${c.ref}</b><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.value)}</span></div>`).join('');
      list.querySelectorAll('[data-ref]').forEach((d) => (d.onclick = () => { this.app.select({ type: 'comp', id: d.dataset.ref }, 'pcbside'); this.focusComp(d.dataset.ref); }));
    };
    render();
    side.querySelector('#pcbFilter').oninput = (e) => render(e.target.value.toLowerCase());
  },
  syncSide(sel) { document.querySelectorAll('#pcbCompList [data-ref]').forEach((d) => d.classList.toggle('active', sel?.type === 'comp' && d.dataset.ref === sel.id)); },
  // ------------------------------------------------------------- görünüm
  resize() {
    const r = this.cv.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    if (r.width < 10) return;
    this.cv.width = r.width * dpr; this.cv.height = r.height * dpr; this.dpr = dpr;
    if (!this.vp) this.fit(); else this.draw();
  },
  fit() {
    const r = this.cv.getBoundingClientRect(), b = this.pcb.board;
    const s = Math.min(r.width / (b.w + 8), r.height / (b.h + 8));
    this.vp = { s, ox: (r.width - b.w * s) / 2, oy: (r.height - b.h * s) / 2 };
    this.draw();
  },
  focusComp(ref) {
    const c = this.byRef[ref]; if (!c) return;
    const r = this.cv.getBoundingClientRect();
    const s = Math.max(this.vp.s, 14);
    const cx = this.flip ? this.pcb.board.w - c.x : c.x;
    this.vp = { s, ox: r.width / 2 - cx * s, oy: r.height / 2 - c.y * s };
    this.draw();
  },
  zoomAt(f, px, py) {
    const r = this.cv.getBoundingClientRect();
    px ??= r.width / 2; py ??= r.height / 2;
    const wx = (px - this.vp.ox) / this.vp.s, wy = (py - this.vp.oy) / this.vp.s;
    this.vp.s /= f; this.vp.ox = px - wx * this.vp.s; this.vp.oy = py - wy * this.vp.s; this.draw();
  },
  toWorld(e) {
    const r = this.cv.getBoundingClientRect();
    let x = (e.clientX - r.left - this.vp.ox) / this.vp.s; const y = (e.clientY - r.top - this.vp.oy) / this.vp.s;
    if (this.flip) x = this.pcb.board.w - x;
    return { x, y };
  },
  setupInput() {
    let drag = null, moved = false;
    this.cv.addEventListener('mousedown', (e) => { drag = { x: e.clientX, y: e.clientY, ox: this.vp.ox, oy: this.vp.oy }; moved = false; });
    window.addEventListener('mousemove', (e) => {
      if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) moved = true; this.vp.ox = drag.ox + dx; this.vp.oy = drag.oy + dy; this.draw(); }
    });
    window.addEventListener('mouseup', () => (drag = null));
    this.cv.addEventListener('wheel', (e) => { e.preventDefault(); const r = this.cv.getBoundingClientRect(); this.zoomAt(Math.pow(1.0015, e.deltaY), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    this.cv.addEventListener('dblclick', () => this.fit());
    this.cv.addEventListener('mousemove', (e) => {
      if (drag) return;
      const w = this.toWorld(e), hit = this.hit(w.x, w.y);
      document.querySelector('#pcbCoord').textContent = `X ${w.x.toFixed(2)}  Y ${w.y.toFixed(2)} mm`;
      if (!hit) { this.app.tip(null); this.cv.style.cursor = 'default'; return; }
      this.cv.style.cursor = 'pointer';
      if (hit.t === 'pad') this.app.tip(`<b>${hit.p.ref}.${hit.p.num}</b> · <span style="color:${this.app.netColor(hit.p.net)}">${esc(hit.p.net || 'NC')}</span><br><span style="color:var(--muted)">${hit.p.w.toFixed(2)}×${hit.p.h.toFixed(2)} mm ${hit.p.drill ? '· delik ' + hit.p.drill[0] + ' mm' : 'SMD'}</span>`, e);
      else if (hit.t === 'track') { const t = hit.tr; this.app.tip(`<b style="color:${this.app.netColor(t.net)}">${esc(t.net)}</b> · ${t.l === 'F' ? 'Üst' : 'Alt'} kat<br><span style="color:var(--muted)">Genişlik ${t.w.toFixed(3)} mm · uzunluk ${Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]).toFixed(2)} mm</span>`, e); }
      else if (hit.t === 'via') this.app.tip(`<b>Via</b> · ${esc(hit.v.net)}<br><span style="color:var(--muted)">Ø ${hit.v.d} / delik ${hit.v.drill} mm</span>`, e);
      else if (hit.t === 'comp') this.app.tip(`<b>${hit.c.ref}</b> ${esc(hit.c.value)}<br><span style="color:var(--muted)">${esc(hit.c.fp)}</span>`, e);
    });
    this.cv.addEventListener('mouseleave', () => this.app.tip(null));
    this.cv.addEventListener('click', (e) => {
      if (moved) return;
      const w = this.toWorld(e), hit = this.hit(w.x, w.y);
      if (!hit) return this.app.select(null, 'pcb');
      if (hit.t === 'pad') return this.app.select(e.shiftKey && hit.p.net ? { type: 'net', id: hit.p.net } : { type: 'comp', id: hit.p.ref }, 'pcb');
      if (hit.t === 'track') return this.app.select({ type: 'net', id: hit.tr.net }, 'pcb');
      if (hit.t === 'via') return this.app.select({ type: 'net', id: hit.v.net }, 'pcb');
      if (hit.t === 'comp') return this.app.select({ type: 'comp', id: hit.c.ref }, 'pcb');
    });
  },
  hit(x, y) {
    const pcb = this.pcb;
    const front = !this.flip;
    const order = front ? ['F', 'B'] : ['B', 'F'];
    for (const v of pcb.vias) if (Math.hypot(v.x - x, v.y - y) < v.d / 2) return { t: 'via', v };
    for (const L of order) {
      if (!this.layers[L]) continue;
      for (const p of pcb.pads) if (p.layers.includes(L)) { const b = padBox(p); if (x >= b.x1 && x <= b.x2 && y >= b.y1 && y <= b.y2) return { t: 'pad', p }; }
      for (const t of pcb.tracks) if (t.l === L && segDist(x, y, t.a, t.b) < t.w / 2) return { t: 'track', tr: t };
    }
    for (const c of pcb.comps) if (x >= c.bb[0] && x <= c.bb[2] && y >= c.bb[1] && y <= c.bb[3]) return { t: 'comp', c };
    return null;
  },
  // ------------------------------------------------------------- çizim
  draw() {
    if (!this.pcb || !this.vp) return;
    const ctx = this.ctx, T = THEMES[this.theme], pcb = this.pcb, dpr = this.dpr || 1;
    const W = this.cv.width / dpr, H = this.cv.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(this.vp.ox, this.vp.oy); ctx.scale(this.vp.s, this.vp.s);
    if (this.flip) { ctx.translate(pcb.board.w, 0); ctx.scale(-1, 1); }
    const px = 1 / this.vp.s;
    const sel = this.app.selection;
    const selNet = sel?.type === 'net' ? sel.id : null;
    const selRef = sel?.type === 'comp' ? sel.id : null;
    const selNets = selRef ? new Set(pcb.pads.filter((p) => p.ref === selRef && p.net && p.net !== 'GND').map((p) => p.net)) : null;
    const dimmed = (net) => (selNet && net !== selNet) || (selNets && !selNets.has(net));
    const hl = (net) => (selNet && net === selNet) || (selNets && selNets.has(net));
    // kart
    roundRect(ctx, 0, 0, pcb.board.w, pcb.board.h, pcb.board.r); ctx.fillStyle = T.board; ctx.fill();
    const layersOrder = this.flip ? ['F', 'B'] : ['B', 'F'];
    for (const L of layersOrder) {
      if (!this.layers[L]) continue;
      const isTop = (L === 'F') !== this.flip;
      const alpha = isTop ? 1 : (this.theme === 'tech' ? 0.75 : 0.25);
      ctx.globalAlpha = alpha;
      // döküm
      if (this.layers.zones) for (const z of pcb.zones || []) if (z.l === L) {
        ctx.fillStyle = L === 'F' ? T.fZone : T.bZone;
        if (selNet || selNets) ctx.globalAlpha = alpha * (hl(z.net) ? 1.6 : 0.35);
        for (const poly of z.fill) {
          ctx.beginPath();
          poly.o.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
          for (const h of poly.h) { h.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
          ctx.fill('evenodd');
        }
        ctx.globalAlpha = alpha;
      }
      // izler
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const t of pcb.tracks) if (t.l === L) {
        ctx.strokeStyle = hl(t.net) ? '#3ddcff' : (L === 'F' ? T.fCu : T.bCu);
        ctx.globalAlpha = alpha * (dimmed(t.net) ? 0.25 : 1);
        ctx.lineWidth = t.w; ctx.beginPath(); ctx.moveTo(t.a[0], t.a[1]); ctx.lineTo(t.b[0], t.b[1]); ctx.stroke();
      }
      // pedler
      for (const p of pcb.pads) if (p.layers.includes(L)) {
        ctx.globalAlpha = alpha * (dimmed(p.net) && p.ref !== selRef ? 0.3 : 1);
        ctx.fillStyle = hl(p.net) ? '#3ddcff' : (L === 'F' ? T.pad : T.padB);
        padPath(ctx, p); ctx.fill();
        if (p.drill) { ctx.fillStyle = T.hole; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.drill[0] / 2, p.drill[1] / 2, 0, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }
    // vialar
    if (this.layers.vias) for (const v of pcb.vias) {
      ctx.globalAlpha = dimmed(v.net) ? 0.3 : 1;
      ctx.fillStyle = hl(v.net) ? '#3ddcff' : T.via; ctx.beginPath(); ctx.arc(v.x, v.y, v.d / 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = T.hole; ctx.beginPath(); ctx.arc(v.x, v.y, v.drill / 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // serigrafi / courtyard / fab
    for (const c of pcb.comps) {
      const isSel = c.ref === selRef;
      if (this.layers.fab) { ctx.strokeStyle = '#7d8a99'; ctx.lineWidth = 0.08; for (const g of c.fab) { ctx.beginPath(); g.p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); } }
      if (this.layers.silk) {
        ctx.strokeStyle = isSel ? '#3ddcff' : T.silk; ctx.fillStyle = ctx.strokeStyle;
        for (const g of c.silk) { ctx.lineWidth = Math.max(g.w || 0.12, 0.08); ctx.beginPath(); g.p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); g.f ? ctx.fill() : ctx.stroke(); }
      }
      if (this.layers.crt || isSel) { ctx.strokeStyle = isSel ? '#3ddcff' : T.crt; ctx.lineWidth = isSel ? 2.2 * px : 0.05; ctx.strokeRect(c.bb[0], c.bb[1], c.bb[2] - c.bb[0], c.bb[3] - c.bb[1]); }
    }
    // kart kenarı
    roundRect(ctx, 0, 0, pcb.board.w, pcb.board.h, pcb.board.r); ctx.strokeStyle = T.edge; ctx.lineWidth = 0.15; ctx.stroke();
    // ratsnest
    if (this.layers.rats) {
      ctx.lineWidth = 1.2 * px; ctx.setLineDash([4 * px, 3 * px]);
      for (const r of this.rats) { ctx.strokeStyle = hl(r.net) ? '#3ddcff' : 'rgba(255,90,160,0.75)'; ctx.beginPath(); ctx.moveTo(...r.a); ctx.lineTo(...r.b); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    // referanslar (aynalamadan bağımsız okunur)
    if (this.layers.refs && this.vp.s > 3.5) {
      ctx.save();
      if (this.flip) { ctx.scale(-1, 1); ctx.translate(-pcb.board.w, 0); }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const c of pcb.comps) {
        const sz = Math.min(1.1, Math.max(0.45, Math.min(c.bb[2] - c.bb[0], c.bb[3] - c.bb[1]) * 0.35));
        if (sz * this.vp.s < 6) continue;
        ctx.font = `600 ${sz}px Cascadia Code, Consolas, monospace`;
        ctx.fillStyle = c.ref === selRef ? '#3ddcff' : 'rgba(255,212,121,0.92)';
        const x = this.flip ? pcb.board.w - (c.bb[0] + c.bb[2]) / 2 : (c.bb[0] + c.bb[2]) / 2;
        ctx.fillText(c.ref, x, (c.bb[1] + c.bb[3]) / 2);
      }
      ctx.restore();
    }
    ctx.restore();
  },
};
export default view;
