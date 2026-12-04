// ============================================================================
// Etkileşimli şema görüntüleyici (SVG) — 6 sayfa, net vurgulama, pan/zoom
// ============================================================================
import { symbolFor } from '../design/symbols.js';
import { SHEET_W, SHEET_H, POWER_NETS, NEG_NETS } from '../design/schematic.js';
import { LIB } from '../design/library.js';

const NS = 'http://www.w3.org/2000/svg';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const RAIL_COLOR = { GND: '#8b96a5', '+5V': '#ffb547', '+5VA': '#ffd07a', '+3V3D': '#5aa9ff', '+3V3RF': '#ff7a45', VIN: '#ffd166', VIN_SW: '#ffd166', '-5V': '#ff5f8a', VNEG_RAW: '#ff5f8a', VNEG_F: '#ff7fa3' };
const SHEET_POS = { PWR: [0, 0], FRONT: [1, 0], THR: [2, 0], CLK: [0, 1], LOGIC: [1, 1], MCU: [2, 1] };
const GAP = 12.7;
const TXT = `font-family="Cascadia Code, Consolas, monospace"`;

function primSvg(p) {
  const st = `stroke-width="${p.w || 0.2}"`;
  const fill = p.fill === 'solid' ? 'class="sf"' : p.fill === 'bg' ? 'class="sb"' : 'fill="none"';
  switch (p.t) {
    case 'line': return `<polyline points="${p.pts.map((q) => q.join(',')).join(' ')}" fill="none" ${st}/>`;
    case 'rect': return `<rect x="${Math.min(p.x1, p.x2)}" y="${Math.min(p.y1, p.y2)}" width="${Math.abs(p.x2 - p.x1)}" height="${Math.abs(p.y2 - p.y1)}" ${fill} ${st} ${p.dash ? 'stroke-dasharray="0.6 0.4"' : ''}/>`;
    case 'circle': return `<circle cx="${p.cx}" cy="${p.cy}" r="${p.r}" ${fill} ${st}/>`;
    case 'poly': return `<polygon points="${p.pts.map((q) => q.join(',')).join(' ')}" ${p.fill === 'none' ? 'fill="none"' : fill} ${st}/>`;
    case 'arc': {
      const a0 = p.a0 * Math.PI / 180, a1 = p.a1 * Math.PI / 180;
      const x0 = p.cx + p.r * Math.cos(a0), y0 = p.cy + p.r * Math.sin(a0), x1 = p.cx + p.r * Math.cos(a1), y1 = p.cy + p.r * Math.sin(a1);
      const large = Math.abs(p.a1 - p.a0) > 180 ? 1 : 0;
      return `<path d="M${x0},${y0} A${p.r},${p.r} 0 ${large} 1 ${x1},${y1}" fill="none" ${st}/>`;
    }
    case 'text': return `<text x="${p.x}" y="${p.y}" font-size="${p.size}" ${TXT} class="sym-t">${esc(p.s)}</text>`;
    default: return '';
  }
}

function partSvg(part, comp) {
  const s = symbolFor(comp.part);
  const tf = `translate(${part.x},${part.y}) rotate(${part.rot})${part.mirror ? ' scale(-1,1)' : ''}`;
  let g = `<g class="el part" data-ref="${comp.ref}"><g transform="${tf}" class="sym">`;
  g += s.prims.map(primSvg).join('');
  // pin çizgileri + isim/numara
  for (const pin of s.pins) {
    const L = pin.len ?? 2.54;
    if (L > 0) {
      const dx = pin.dir === 'L' ? 1 : pin.dir === 'R' ? -1 : 0, dy = pin.dir === 'U' ? 1 : pin.dir === 'D' ? -1 : 0;
      g += `<line class="pin" x1="${pin.x}" y1="${pin.y}" x2="${pin.x + dx * L}" y2="${pin.y + dy * L}" stroke-width="0.2"/>`;
    }
  }
  g += '</g>';
  // metinler (döndürülmeden)
  const rot = ((part.rot % 360) + 360) % 360;
  const two = s.pins.length === 2 && LIB[comp.part].kind === 'passive';
  if (s.showPinNames || s.showPinNums) {
    for (const pin of s.pins) {
      if ((pin.len ?? 2.54) === 0) continue;
      const [ex, ey] = [part.x + rx(pin.x, pin.y, rot, part.mirror)[0], part.y + rx(pin.x, pin.y, rot, part.mirror)[1]];
      const d = rdir(pin.dir, rot, part.mirror);
      const L = pin.len ?? 2.54;
      const inx = d === 'L' ? ex + L : d === 'R' ? ex - L : ex, iny = d === 'U' ? ey + L : d === 'D' ? ey - L : ey;
      if (s.showPinNames && LIB[comp.part].kind === 'ic' && !['OPAMP', 'BUF', 'INV', 'REG'].includes(LIB[comp.part].symbol) || LIB[comp.part].symbol === 'REG3' || LIB[comp.part].symbol === 'LM2596' || LIB[comp.part].symbol === 'DCJACK' || LIB[comp.part].symbol === 'ENC') {
        const nm = esc(pin.name);
        if (d === 'L') g += `<text x="${inx + 0.6}" y="${iny + 0.45}" font-size="1.15" ${TXT} class="pn">${nm}</text>`;
        else if (d === 'R') g += `<text x="${inx - 0.6}" y="${iny + 0.45}" font-size="1.15" ${TXT} class="pn" text-anchor="end">${nm}</text>`;
        else if (d === 'U') g += `<text x="${inx + 0.45}" y="${iny + 0.6}" font-size="1.15" ${TXT} class="pn" transform="rotate(90 ${inx + 0.45} ${iny + 0.6})">${nm}</text>`;
        else g += `<text x="${inx + 0.45}" y="${iny - 0.6}" font-size="1.15" ${TXT} class="pn" text-anchor="end" transform="rotate(90 ${inx + 0.45} ${iny - 0.6})">${nm}</text>`;
      }
      if (s.showPinNums !== false && LIB[comp.part].kind === 'ic' || comp.part.startsWith('HDR')) {
        const mx = (ex + inx) / 2, my = (ey + iny) / 2;
        if (d === 'L' || d === 'R') g += `<text x="${mx}" y="${my - 0.35}" font-size="0.95" ${TXT} class="pnum" text-anchor="middle">${esc(pin.num)}</text>`;
        else g += `<text x="${mx - 0.35}" y="${my}" font-size="0.95" ${TXT} class="pnum" text-anchor="end">${esc(pin.num)}</text>`;
      }
    }
  }
  // ref/değer konumu
  const bb = s.bbox;
  const corners = [[bb.x1, bb.y1], [bb.x2, bb.y1], [bb.x1, bb.y2], [bb.x2, bb.y2]].map(([x, y]) => rx(x, y, rot, part.mirror));
  const X1 = part.x + Math.min(...corners.map((c) => c[0])), X2 = part.x + Math.max(...corners.map((c) => c[0]));
  const Y1 = part.y + Math.min(...corners.map((c) => c[1])), Y2 = part.y + Math.max(...corners.map((c) => c[1]));
  const val = esc(comp.value);
  if (two) {
    if (rot === 0 || rot === 180) g += `<text x="${part.x}" y="${part.y - 1.7}" font-size="1.3" ${TXT} class="ref" text-anchor="middle">${comp.ref}</text><text x="${part.x}" y="${part.y + 2.7}" font-size="1.15" ${TXT} class="val" text-anchor="middle">${val}</text>`;
    else {
      const ox = comp.part === 'LED' ? 3.0 : 1.7;
      const sp = String(comp.value).indexOf(' ');
      const v1 = sp > 0 ? esc(comp.value.slice(0, sp)) : val, v2 = sp > 0 ? esc(comp.value.slice(sp + 1)) : '';
      g += `<text x="${part.x + ox}" y="${part.y - 0.4}" font-size="1.3" ${TXT} class="ref">${comp.ref}</text><text x="${part.x + ox}" y="${part.y + 1.2}" font-size="1.1" ${TXT} class="val">${v1}</text>${v2 ? `<text x="${part.x + ox}" y="${part.y + 2.6}" font-size="0.95" ${TXT} class="val" opacity=".75">${v2}</text>` : ''}`;
    }
  } else if (LIB[comp.part].kind === 'ic' && s.W) {
    const bx2 = part.x + s.W / 2, by1 = part.y - s.H / 2, by2 = part.y + s.H / 2;
    g += `<text x="${bx2 + 0.6}" y="${by1 - 0.7}" font-size="1.45" ${TXT} class="ref">${comp.ref}</text><text x="${bx2 + 0.6}" y="${by2 + 1.9}" font-size="1.2" ${TXT} class="val">${val}</text>`;
  } else {
    g += `<text x="${X2 + 0.6}" y="${Y1 + 1.0}" font-size="1.35" ${TXT} class="ref">${comp.ref}</text><text x="${X2 + 0.6}" y="${Y1 + 2.6}" font-size="1.1" ${TXT} class="val">${val}</text>`;
  }
  if (comp.dnp) g += `<text x="${X1}" y="${Y2 + 1.6}" font-size="1.1" ${TXT} fill="#ffc247">DNP</text>`;
  g += `<rect class="hit" x="${X1 - 0.3}" y="${Y1 - 0.3}" width="${X2 - X1 + 0.6}" height="${Y2 - Y1 + 0.6}"/>`;
  return g + '</g>';
}
function rx(x, y, rot, mirror) { if (mirror) x = -x; switch (rot) { case 90: return [-y, x]; case 180: return [-x, -y]; case 270: return [y, -x]; default: return [x, y]; } }
function rdir(d, rot, mirror) { const D = ['R', 'D', 'L', 'U']; if (mirror) d = d === 'L' ? 'R' : d === 'R' ? 'L' : d; return D[(D.indexOf(d) + rot / 90) % 4]; }

function flagSvg(f, color) {
  const { x, y, dir, net } = f;
  if (f.kind === 'power') {
    const c = RAIL_COLOR[net] || '#ffb547';
    const v = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] }[dir];
    const px = -v[1], py = v[0]; // dik
    const P = (a, b) => `${x + v[0] * a + px * b},${y + v[1] * a + py * b}`;
    let s = `<g class="el flag" data-net="${esc(net)}" style="--c:${c}"><line x1="${x}" y1="${y}" x2="${x + v[0] * 0.9}" y2="${y + v[1] * 0.9}" stroke="${c}" stroke-width="0.2"/>`;
    if (net === 'GND') {
      s += `<line x1="${P(0.9, -1.3).split(',')[0]}" y1="${P(0.9, -1.3).split(',')[1]}" x2="${P(0.9, 1.3).split(',')[0]}" y2="${P(0.9, 1.3).split(',')[1]}" stroke="${c}" stroke-width="0.25"/>`;
      s += `<line x1="${P(1.5, -0.85).split(',')[0]}" y1="${P(1.5, -0.85).split(',')[1]}" x2="${P(1.5, 0.85).split(',')[0]}" y2="${P(1.5, 0.85).split(',')[1]}" stroke="${c}" stroke-width="0.25"/>`;
      s += `<line x1="${P(2.1, -0.4).split(',')[0]}" y1="${P(2.1, -0.4).split(',')[1]}" x2="${P(2.1, 0.4).split(',')[0]}" y2="${P(2.1, 0.4).split(',')[1]}" stroke="${c}" stroke-width="0.25"/>`;
    } else {
      const neg = NEG_NETS.has(net);
      if (neg) s += `<polygon points="${P(0.9, -0.9)} ${P(0.9, 0.9)} ${P(2.0, 0)}" fill="${c}"/>`;
      else s += `<line x1="${P(0.9, -1.1).split(',')[0]}" y1="${P(0.9, -1.1).split(',')[1]}" x2="${P(0.9, 1.1).split(',')[0]}" y2="${P(0.9, 1.1).split(',')[1]}" stroke="${c}" stroke-width="0.3"/>`;
      const lbl = esc(net.replace('VNEG_RAW', '−9V RAW').replace('VNEG_F', '−9V FLT').replace('-5V', '−5V'));
      const tx = dir === 'U' ? `x="${x}" y="${y - (neg ? 2.6 : 1.6)}" text-anchor="middle"` : dir === 'D' ? `x="${x}" y="${y + (neg ? 3.4 : 2.6)}" text-anchor="middle"` : dir === 'L' ? `x="${x - (neg ? 2.4 : 1.5)}" y="${y + 0.45}" text-anchor="end"` : `x="${x + (neg ? 2.4 : 1.5)}" y="${y + 0.45}"`;
      s += `<text ${tx} font-size="1.25" ${TXT} fill="${c}" font-weight="600">${lbl}</text>`;
    }
    return s + '</g>';
  }
  // net etiketi
  const L = net.length * 0.82 + 1.0, H = 1.9;
  let rect, tx;
  if (dir === 'L') { rect = [x - L - 0.3, y - H / 2, L, H]; tx = `x="${x - 0.8}" y="${y + 0.45}" text-anchor="end"`; }
  else if (dir === 'R') { rect = [x + 0.3, y - H / 2, L, H]; tx = `x="${x + 0.8}" y="${y + 0.45}"`; }
  else if (dir === 'U') { rect = [x - L / 2, y - H - 0.4, L, H]; tx = `x="${x}" y="${y - 0.4 - H / 2 + 0.45}" text-anchor="middle"`; }
  else { rect = [x - L / 2, y + 0.4, L, H]; tx = `x="${x}" y="${y + 0.4 + H / 2 + 0.45}" text-anchor="middle"`; }
  return `<g class="el flag lbl" data-net="${esc(net)}" style="--c:${color}"><rect x="${rect[0]}" y="${rect[1]}" width="${rect[2]}" height="${rect[3]}" rx="0.5" fill="${color}22" stroke="${color}" stroke-width="0.15"/><circle cx="${x}" cy="${y}" r="0.3" fill="${color}"/><text ${tx} font-size="1.2" ${TXT} fill="${color}">${esc(net)}</text></g>`;
}

function sheetSvg(sh, app, idx) {
  const comp = app.design.compByRef;
  let s = `<g class="sheet" data-sheet="${sh.id}">`;
  s += `<rect class="paper" x="0" y="0" width="${SHEET_W}" height="${SHEET_H}" rx="1.2"/>`;
  s += `<rect class="frame" x="4" y="4" width="${SHEET_W - 8}" height="${SHEET_H - 8}" fill="none"/>`;
  // başlık bloğu
  const tx = SHEET_W - 104, ty = SHEET_H - 22;
  s += `<g class="tblock"><rect x="${tx}" y="${ty}" width="100" height="18" fill="none"/><line x1="${tx}" y1="${ty + 7}" x2="${tx + 100}" y2="${ty + 7}"/><line x1="${tx + 70}" y1="${ty + 7}" x2="${tx + 70}" y2="${ty + 18}"/>
    <text x="${tx + 2}" y="${ty + 5}" font-size="3" ${TXT} class="tb1">ETS-2G · ${esc(sh.name)}</text>
    <text x="${tx + 2}" y="${ty + 11.5}" font-size="1.6" ${TXT} class="tb2">${esc(sh.desc).slice(0, 62)}</text>
    <text x="${tx + 2}" y="${ty + 15.5}" font-size="1.6" ${TXT} class="tb2">2 GHz ETS örnekleme osiloskobu · FR-4 2 katman</text>
    <text x="${tx + 72}" y="${ty + 11.5}" font-size="1.8" ${TXT} class="tb2">Sayfa ${idx + 1}/6</text>
    <text x="${tx + 72}" y="${ty + 15.5}" font-size="1.8" ${TXT} class="tb2">Rev 1.0</text></g>`;
  for (const b of sh.boxes) s += `<g class="box"><rect x="${b.x1}" y="${b.y1}" width="${b.x2 - b.x1}" height="${b.y2 - b.y1}" rx="1"/><text x="${b.x1 + 1.2}" y="${b.y1 + 2.6}" font-size="1.7" ${TXT}>${esc(b.title)}</text></g>`;
  for (const t of sh.texts) s += `<text x="${t.x}" y="${t.y}" font-size="${t.size}" ${TXT} class="note-t${t.color === 'warn' ? ' warn' : ''}">${esc(t.s)}</text>`;
  for (const w of sh.wires) s += `<line class="el wire" data-net="${esc(w.net)}" x1="${w.a[0]}" y1="${w.a[1]}" x2="${w.b[0]}" y2="${w.b[1]}"/>`;
  for (const j of sh.junctions) s += `<circle class="el junc" data-net="${esc(j.net)}" cx="${j.x}" cy="${j.y}" r="0.42"/>`;
  for (const p of sh.parts) s += partSvg(p, comp[p.ref]);
  for (const p of sh.pins) if (p.net) s += `<circle class="el pinend" data-net="${esc(p.net)}" data-ref="${p.ref}" cx="${p.x}" cy="${p.y}" r="0.28"/>`;
  for (const n of sh.ncs) s += `<g class="nc"><line x1="${n.x - 0.7}" y1="${n.y - 0.7}" x2="${n.x + 0.7}" y2="${n.y + 0.7}"/><line x1="${n.x - 0.7}" y1="${n.y + 0.7}" x2="${n.x + 0.7}" y2="${n.y - 0.7}"/></g>`;
  for (const f of sh.flags) s += flagSvg(f, app.netColor(f.net));
  return s + '</g>';
}

const view = {
  mount(el, app) {
    this.app = app;
    el.innerHTML = `<div class="workspace">
      <aside class="side" id="schSide"></aside>
      <div class="canvas-wrap" id="schWrap">
        <div class="canvas-tools">
          <button class="tbtn" data-act="fit">⤢ Sayfaya sığdır</button>
          <button class="tbtn" data-act="all">▦ Tüm sayfalar</button>
          <button class="tbtn" data-act="zin">＋</button><button class="tbtn" data-act="zout">－</button>
          <button class="tbtn on" data-act="grid">Izgara</button>
        </div>
        <svg id="schSvg" xmlns="${NS}"></svg>
        <div class="coord" id="schCoord"></div>
        <div class="canvas-hint">Tıkla: seç · Sürükle: kaydır · Tekerlek: yakınlaştır · Çift tık: sığdır</div>
      </div>
      <aside class="inspector" id="schInsp"></aside></div>`;
    this.svg = el.querySelector('#schSvg');
    this.insp = el.querySelector('#schInsp');
    this.wrap = el.querySelector('#schWrap');
    const sch = app.sch;
    // çizim
    let body = `<defs><pattern id="gridp" width="2.54" height="2.54" patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r="0.09" fill="#2a3746"/></pattern>
      <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="0.35" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g id="schRoot">`;
    sch.sheets.forEach((sh, i) => {
      const [cx, cy] = SHEET_POS[sh.id];
      body += `<g transform="translate(${cx * (SHEET_W + GAP)},${cy * (SHEET_H + GAP)})">${sheetSvg(sh, app, i)}<rect class="gridov" x="0" y="0" width="${SHEET_W}" height="${SHEET_H}" fill="url(#gridp)" pointer-events="none"/></g>`;
    });
    body += '</g>';
    this.svg.innerHTML = body;
    this.svg.insertAdjacentHTML('afterbegin', `<style>
      .paper{fill:#0d141c;stroke:#2a3746;stroke-width:0.35}.frame{stroke:#243243;stroke-width:0.25}
      .tblock rect,.tblock line{stroke:#2f4053;stroke-width:0.25}.tb1{fill:#cfe6ff;font-weight:700}.tb2{fill:#7f93a8}
      .box rect{fill:#3ddcff05;stroke:#2c3b4d;stroke-width:0.25;stroke-dasharray:1.2 0.8}.box text{fill:#6e8499}
      .note-t{fill:#8ea2b8}.note-t.warn{fill:#ffc247}
      .sym polyline,.sym rect,.sym circle,.sym polygon,.sym path{stroke:#c7d3e0}.sym .sb{fill:#131d29}.sym .sf{fill:#c7d3e0}.sym .pin{stroke:#93a3b5}
      .sym-t{fill:#c7d3e0}.pn{fill:#9fb3c8}.pnum{fill:#5d7186}.ref{fill:#ffd479;font-weight:700}.val{fill:#7fd4ff}
      .wire{stroke:#36c275;stroke-width:0.22;stroke-linecap:round}.junc{fill:#36c275}.pinend{fill:#36c27555}
      .nc line{stroke:#ff5a5a;stroke-width:0.22}.hit{fill:transparent;cursor:pointer}.part:hover .sym polyline,.part:hover .sym rect{stroke:#3ddcff}
      .flag{cursor:pointer}.wire,.junc{cursor:pointer}
      svg.dim .el{opacity:.16}svg.dim .el.hl{opacity:1}svg.dim .part.hl .sym *{stroke:#3ddcff}
      .wire.hl{stroke:#3ddcff;stroke-width:0.45;filter:url(#glow)}.junc.hl{fill:#3ddcff}.pinend.hl{fill:#3ddcff;r:0.5}
      .part.sel .sym rect.sb,.part.sel .sym polygon{fill:#0f2b38}.part.sel .sym *{stroke:#3ddcff}
      .gridov{display:block}svg.nogrid .gridov{display:none}
    </style>`);
    this.root = this.svg.querySelector('#schRoot');
    this.sheetIdx = 0;
    this.buildSide();
    this.setupPanZoom();
    // tıklama
    this.svg.addEventListener('click', (e) => {
      if (this.dragMoved) return;
      const net = e.target.closest('[data-net]'), part = e.target.closest('.part');
      if (part && (!net || net.classList.contains('pinend') === false && e.target.classList.contains('hit'))) app.select({ type: 'comp', id: part.dataset.ref }, 'sch');
      else if (net) app.select({ type: 'net', id: net.dataset.net }, 'sch');
      else if (part) app.select({ type: 'comp', id: part.dataset.ref }, 'sch');
      else app.select(null, 'sch');
    });
    this.svg.addEventListener('mousemove', (e) => {
      const net = e.target.closest('[data-net]'), part = e.target.closest('.part');
      if (part && e.target.classList.contains('hit')) { const c = app.design.compByRef[part.dataset.ref]; app.tip(`<b>${c.ref}</b> ${esc(c.value)}<br><span style="color:var(--muted)">${esc((c.desc || '').slice(0, 120))}</span>`, e); }
      else if (net) { const n = net.dataset.net; app.tip(`<b style="color:${app.netColor(n)}">${esc(n)}</b> · ${app.design.NETS.get(n)?.nodes.length} bağlantı<br><span style="color:var(--muted)">${esc(app.design.NETINFO[n]?.std || '')}</span>`, e); }
      else app.tip(null);
      const p = this.toWorld(e);
      const [sx, sy] = [Math.floor(p.x / (SHEET_W + GAP)), Math.floor(p.y / (SHEET_H + GAP))];
      el.querySelector('#schCoord').textContent = `x ${(p.x - sx * (SHEET_W + GAP)).toFixed(2)}  y ${(p.y - sy * (SHEET_H + GAP)).toFixed(2)} mm`;
    });
    this.svg.addEventListener('mouseleave', () => app.tip(null));
    el.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => {
      const a = b.dataset.act;
      if (a === 'fit') this.fitSheet(this.sheetIdx);
      if (a === 'all') this.fitAll();
      if (a === 'zin') this.zoom(0.7);
      if (a === 'zout') this.zoom(1.4);
      if (a === 'grid') { b.classList.toggle('on'); this.svg.classList.toggle('nogrid'); }
    }));
    app.onSelect((sel) => this.highlight(sel));
    app.renderInspector(this.insp, app.selection);
    let fitted = false;
    new ResizeObserver(() => { const r = this.svg.getBoundingClientRect(); if (r.width > 50 && r.height > 50) { fitted = true; this.fitSheet(this.sheetIdx); } }).observe(this.svg);
  },
  onShow() { this.highlight(this.app.selection); },
  buildSide() {
    const app = this.app, side = document.querySelector('#schSide');
    const sheets = app.sch.sheets.map((sh, i) => `<div class="navitem" data-sheet="${i}"><span class="sw" style="background:#3ddcff33;border:1px solid #3ddcff"></span>${i + 1}. ${esc(sh.name)}<span class="cnt">${sh.parts.length}</span></div>`).join('');
    const classes = Object.entries(app.design.NETCLASS).map(([k, v]) => {
      const nets = [...app.design.NETS.keys()].filter((n) => (app.design.NETINFO[n]?.cls || 'DIG') === k).sort();
      return `<h3>${esc(v.name)} <span style="color:var(--dim)">(${nets.length})</span></h3>` + nets.map((n) => `<div class="navitem" data-net="${esc(n)}"><span class="sw" style="background:${v.color}"></span>${esc(n)}<span class="cnt">${app.design.NETS.get(n).nodes.length}</span></div>`).join('');
    }).join('');
    side.innerHTML = `<h3>Sayfalar</h3>${sheets}<div class="navitem" data-all="1"><span class="sw" style="background:#7cf0c533;border:1px solid #7cf0c5"></span>Tüm sayfalar (genel)</div>
      <h3>Doğrulama</h3><div class="navitem" style="cursor:default">${app.sch.errors.length ? `<span style="color:var(--err)">✗ ${app.sch.errors.length} şema hatası</span>` : '<span style="color:var(--ok)">✓ Tel/etiket kısa devresi yok</span>'}</div>
      <h3>Netler</h3>${classes}`;
    side.querySelectorAll('[data-sheet]').forEach((d) => (d.onclick = () => { this.fitSheet(+d.dataset.sheet); }));
    side.querySelector('[data-all]').onclick = () => this.fitAll();
    side.querySelectorAll('[data-net]').forEach((d) => (d.onclick = () => app.select({ type: 'net', id: d.dataset.net }, 'side')));
    this.side = side;
  },
  setupPanZoom() {
    this.vb = { x: 0, y: 0, w: 300, h: 200 };
    const apply = () => this.svg.setAttribute('viewBox', `${this.vb.x} ${this.vb.y} ${this.vb.w} ${this.vb.h}`);
    this.apply = apply;
    let drag = null;
    this.svg.addEventListener('mousedown', (e) => { drag = { x: e.clientX, y: e.clientY, vb: { ...this.vb } }; this.dragMoved = false; });
    window.addEventListener('mousemove', (e) => {
      if (!drag) return;
      const r = this.svg.getBoundingClientRect();
      const s = this.vb.w / r.width;
      const dx = (e.clientX - drag.x) * s, dy = (e.clientY - drag.y) * s;
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 3) this.dragMoved = true;
      this.vb.x = drag.vb.x - dx; this.vb.y = drag.vb.y - dy; apply();
    });
    window.addEventListener('mouseup', () => { drag = null; setTimeout(() => (this.dragMoved = false), 0); });
    this.svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const p = this.toWorld(e);
      const f = Math.pow(1.0015, e.deltaY);
      this.vb.x = p.x - (p.x - this.vb.x) * f; this.vb.y = p.y - (p.y - this.vb.y) * f; this.vb.w *= f; this.vb.h *= f; apply();
    }, { passive: false });
    this.svg.addEventListener('dblclick', () => this.fitSheet(this.sheetIdx));
  },
  toWorld(e) {
    const r = this.svg.getBoundingClientRect();
    const s = Math.max(this.vb.w / r.width, this.vb.h / r.height);
    const ox = this.vb.x + (this.vb.w - r.width * s) / 2, oy = this.vb.y + (this.vb.h - r.height * s) / 2;
    return { x: ox + (e.clientX - r.left) * s, y: oy + (e.clientY - r.top) * s };
  },
  zoom(f) { const cx = this.vb.x + this.vb.w / 2, cy = this.vb.y + this.vb.h / 2; this.vb.w *= f; this.vb.h *= f; this.vb.x = cx - this.vb.w / 2; this.vb.y = cy - this.vb.h / 2; this.apply(); },
  fitRect(x, y, w, h) {
    const r = this.svg.getBoundingClientRect();
    const ar = r.width / r.height;
    let W = w * 1.04, H = h * 1.04;
    if (W / H < ar) W = H * ar; else H = W / ar;
    this.vb = { x: x + w / 2 - W / 2, y: y + h / 2 - H / 2, w: W, h: H }; this.apply();
  },
  fitSheet(i) {
    this.sheetIdx = i;
    const sh = this.app.sch.sheets[i]; const [cx, cy] = SHEET_POS[sh.id];
    this.fitRect(cx * (SHEET_W + GAP), cy * (SHEET_H + GAP), SHEET_W, SHEET_H);
    this.side?.querySelectorAll('[data-sheet]').forEach((d) => d.classList.toggle('active', +d.dataset.sheet === i));
  },
  fitAll() { this.fitRect(0, 0, 3 * SHEET_W + 2 * GAP, 2 * SHEET_H + GAP); this.side?.querySelectorAll('[data-sheet]').forEach((d) => d.classList.remove('active')); },
  highlight(sel) {
    const app = this.app;
    app.renderInspector(this.insp, sel);
    this.svg.querySelectorAll('.hl,.sel').forEach((e) => e.classList.remove('hl', 'sel'));
    this.side?.querySelectorAll('[data-net]').forEach((d) => d.classList.toggle('active', sel?.type === 'net' && d.dataset.net === sel.id));
    if (!sel) { this.svg.classList.remove('dim'); return; }
    this.svg.classList.add('dim');
    if (sel.type === 'net') {
      this.svg.querySelectorAll(`[data-net="${CSS.escape(sel.id)}"]`).forEach((e) => e.classList.add('hl'));
      const refs = new Set(app.design.NETS.get(sel.id)?.nodes.map((n) => n.ref));
      this.svg.querySelectorAll('.part').forEach((p) => { if (refs.has(p.dataset.ref)) p.classList.add('hl'); });
    } else {
      const p = this.svg.querySelector(`.part[data-ref="${CSS.escape(sel.id)}"]`);
      if (p) {
        p.classList.add('hl', 'sel');
        const nets = new Set(Object.values(app.design.compByRef[sel.id].pins).filter((n) => n && n !== 'GND'));
        this.svg.querySelectorAll('[data-net]').forEach((e) => { if (nets.has(e.dataset.net)) e.classList.add('hl'); });
        // sayfaya git
        const c = app.design.compByRef[sel.id];
        const idx = app.sch.sheets.findIndex((s) => s.id === c.sheet);
        if (idx >= 0 && idx !== this.sheetIdx) this.fitSheet(idx);
      }
    }
  },
};
export default view;
