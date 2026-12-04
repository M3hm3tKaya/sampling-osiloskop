// ============================================================================
// ETS-2G → KiCad 6 şeması (.kicad_sch) — EasyEDA Pro "İçe Aktar → KiCad" ile açılır.
// Tek sayfa (6 bölüm 3×2 ızgarada), gömülü sembol kütüphanesi, güç sembolleri, etiketler.
// Kullanım: node tools/export-kicad.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { buildSchematic, SHEET_W, SHEET_H, POWER_NETS, NEG_NETS } from '../public/js/design/schematic.js';
import { symbolFor } from '../public/js/design/symbols.js';
import { LIB } from '../public/js/design/library.js';
import { COMPONENTS, NETS, compByRef } from '../public/js/design/design.js';

const OUT = path.resolve('export');
const KICAD_FP_DIR = process.env.KICAD10_FOOTPRINT_DIR || path.join(process.env.KICAD_DIR || path.join(process.env.LOCALAPPDATA || '', 'Programs/KiCad/10.0'), 'share/kicad/footprints');
fs.mkdirSync(OUT, { recursive: true });
const GAP = 12.7, MARGIN = 10.16;
const SHEET_POS = { PWR: [0, 0], FRONT: [1, 0], THR: [2, 0], CLK: [0, 1], LOGIC: [1, 1], MCU: [2, 1] };
const PAGE_W = Math.ceil(3 * SHEET_W + 2 * GAP + 2 * MARGIN), PAGE_H = Math.ceil(2 * SHEET_H + GAP + 2 * MARGIN + 45);   // +45 mm: KiCad sayfa başlık bloğu sayfaların altına
const n = (v) => +(+v).toFixed(4);
const q = (s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
let uuidCounter = 0;
const uid = (seed = '') => { const h = crypto.createHash('sha1').update('ets2g:' + seed + ':' + (uuidCounter++)).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; };
// KiCad pin adı: birleşik üst çizgi → ~{...}, Unicode eksi → '-'
const kname = (s) => String(s).replace(/([A-Za-z0-9_+]+)̅/g, '~{$1}').replace(/−/g, '-').replace(/−/g, '-');
const TYPE = { in: 'input', out: 'output', bidi: 'bidirectional', pas: 'passive', pwr: 'power_in', pwo: 'power_out', nc: 'no_connect', oe: 'open_emitter' };
const DIR_ANG = { L: 0, R: 180, U: 270, D: 90 };   // kütüphane (y yukarı): pin bağlantı ucundan gövdeye yön
import { FP, fpOf } from './lib/fpmap.mjs';
const stroke = (w = 0.254, type = 'default') => `(stroke (width ${w}) (type ${type}) (color 0 0 0 0))`;
const font = (s = 1.27) => `(effects (font (size ${s} ${s})))`;

// ---------------------------------------------------------------- sembol kütüphanesi
function primToLib(p) {
  const pt = ([x, y]) => `(xy ${n(x)} ${n(-y)})`;
  const fill = p.fill === 'solid' ? 'outline' : p.fill === 'bg' ? 'background' : 'none';
  switch (p.t) {
    case 'line': return `(polyline (pts ${p.pts.map(pt).join(' ')}) ${stroke(0.254)} (fill (type none)))`;
    case 'rect': return `(rectangle (start ${n(p.x1)} ${n(-p.y1)}) (end ${n(p.x2)} ${n(-p.y2)}) ${stroke(0.254, p.dash ? 'dash' : 'default')} (fill (type ${fill})))`;
    case 'circle': return `(circle (center ${n(p.cx)} ${n(-p.cy)}) (radius ${n(p.r)}) ${stroke(0.254)} (fill (type ${fill})))`;
    case 'poly': return `(polyline (pts ${[...p.pts, p.pts[0]].map(pt).join(' ')}) ${stroke(0.254)} (fill (type ${p.fill === 'none' ? 'none' : fill})))`;
    case 'arc': {
      const P = (a) => [p.cx + p.r * Math.cos(a * Math.PI / 180), p.cy + p.r * Math.sin(a * Math.PI / 180)];
      const [a, m, b] = [P(p.a0), P((p.a0 + p.a1) / 2), P(p.a1)];
      return `(arc (start ${n(a[0])} ${n(-a[1])}) (mid ${n(m[0])} ${n(-m[1])}) (end ${n(b[0])} ${n(-b[1])}) ${stroke(0.254)} (fill (type none)))`;
    }
    case 'text': return `(text ${q(p.s)} (at ${n(p.x)} ${n(-p.y)} 0) ${font(p.size)})`;
    default: return '';
  }
}
function libSymbol(part) {
  const def = LIB[part], s = symbolFor(part);
  const name = `ETS2G:${part}`;
  const showNames = s.showPinNames && def.kind === 'ic' && !['OPAMP', 'BUF', 'INV'].includes(def.symbol) || ['REG3', 'LM2596', 'DCJACK', 'ENC'].includes(def.symbol);
  const showNums = def.kind === 'ic' || part.startsWith('HDR');
  const pins = s.pins.map((p) => `(pin ${TYPE[p.type]} line (at ${n(p.x)} ${n(-p.y)} ${DIR_ANG[p.dir]}) (length ${n(p.len ?? 2.54)}) (name ${q(kname(p.name))} ${font(1.0)}) (number ${q(p.num)} ${font(1.0)}))`);
  for (const h of s.hiddenPins) pins.push(`(pin ${TYPE[h.type] || 'no_connect'} line (at 0 0 0) (length 0) hide (name ${q(kname(h.name))} ${font(1.0)}) (number ${q(h.num)} ${font(1.0)}))`);
  return `(symbol ${q(name)} ${showNums ? '' : '(pin_numbers hide)'} (pin_names (offset 0.508)${showNames ? '' : ' hide'}) (in_bom yes) (on_board yes)
      (property "Reference" ${q(def.prefix)} (id 0) (at 0 0 0) ${font()})
      (property "Value" ${q(part)} (id 1) (at 0 0 0) ${font()})
      (property "Footprint" "" (id 2) (at 0 0 0) (effects (font (size 1.27 1.27)) hide))
      (property "Datasheet" ${q(def.ds || '')} (id 3) (at 0 0 0) (effects (font (size 1.27 1.27)) hide))
      (symbol ${q(part + '_0_1')} ${s.prims.map(primToLib).join(' ')})
      (symbol ${q(part + '_1_1')} ${pins.join(' ')}))`;
}
function powerSymbol(net) {
  const nm = 'PWR_' + net.replace(/[^A-Za-z0-9]/g, (c) => ({ '+': 'P', '-': 'N' }[c] || '_'));
  const down = net === 'GND' || NEG_NETS.has(net);
  let g;
  if (net === 'GND') g = `(polyline (pts (xy 0 0) (xy 0 -0.9)) ${stroke()} (fill (type none))) (polyline (pts (xy -1.3 -0.9) (xy 1.3 -0.9)) ${stroke()} (fill (type none))) (polyline (pts (xy -0.85 -1.5) (xy 0.85 -1.5)) ${stroke()} (fill (type none))) (polyline (pts (xy -0.4 -2.1) (xy 0.4 -2.1)) ${stroke()} (fill (type none)))`;
  else if (down) g = `(polyline (pts (xy 0 0) (xy 0 -0.9)) ${stroke()} (fill (type none))) (polyline (pts (xy -0.9 -0.9) (xy 0.9 -0.9) (xy 0 -2) (xy -0.9 -0.9)) ${stroke()} (fill (type outline)))`;
  else g = `(polyline (pts (xy 0 0) (xy 0 0.9)) ${stroke()} (fill (type none))) (polyline (pts (xy -1.1 0.9) (xy 1.1 0.9)) ${stroke(0.3)} (fill (type none)))`;
  return {
    nm, down,
    lib: `(symbol ${q('ETS2G:' + nm)} (power) (pin_names (offset 0)) (in_bom yes) (on_board yes)
      (property "Reference" "#PWR" (id 0) (at 0 ${down ? -3 : 3} 0) (effects (font (size 1.27 1.27)) hide))
      (property "Value" ${q(net)} (id 1) (at 0 ${down ? -3.2 : 2.6} 0) ${font(1.27)})
      (property "Footprint" "" (id 2) (at 0 0 0) (effects (font (size 1.27 1.27)) hide))
      (property "Datasheet" "" (id 3) (at 0 0 0) (effects (font (size 1.27 1.27)) hide))
      (symbol ${q(nm + '_0_1')} ${g})
      (symbol ${q(nm + '_1_1')} (pin power_in line (at 0 0 ${down ? 270 : 90}) (length 0) hide (name ${q(net)} ${font()}) (number "1" ${font()}))))`,
  };
}
const PWR_FLAG_LIB = `(symbol "ETS2G:PWR_FLAG" (power) (pin_numbers hide) (pin_names (offset 0) hide) (in_bom yes) (on_board yes)
      (property "Reference" "#FLG" (id 0) (at 0 1.905 0) (effects (font (size 1.27 1.27)) hide))
      (property "Value" "PWR_FLAG" (id 1) (at 0 3.81 0) (effects (font (size 1.0 1.0))))
      (property "Footprint" "" (id 2) (at 0 0 0) (effects (font (size 1.27 1.27)) hide))
      (property "Datasheet" "" (id 3) (at 0 0 0) (effects (font (size 1.27 1.27)) hide))
      (symbol "PWR_FLAG_0_0" (pin power_out line (at 0 0 90) (length 0) (name "pwr" ${font()}) (number "1" ${font()})))
      (symbol "PWR_FLAG_0_1" (polyline (pts (xy 0 0) (xy 0 1.27) (xy -1.016 1.905) (xy 0 2.54) (xy 1.016 1.905) (xy 0 1.27)) ${stroke()} (fill (type none)))))`;

// ---------------------------------------------------------------- dışa aktarım
export function exportKicad() {
  const { sheets, errors } = buildSchematic();
  if (errors.length) throw new Error('Şema hataları: ' + errors.join('; '));
  const parts = [...new Set(COMPONENTS.map((c) => c.part))];
  const powerNets = [...new Set(sheets.flatMap((s) => s.flags.filter((f) => f.kind === 'power').map((f) => f.net)))];
  const pw = Object.fromEntries(powerNets.map((nt) => [nt, powerSymbol(nt)]));
  const body = [];
  const inst = [];
  let pwrN = 1, flgN = 1;
  const flagAt = {};
  // Etiketsiz adlandırılmış netler: KiCad "Net-(U4-FB)" gibi otomatik ad üretir → PCB eşliği bozulur.
  // Her birine, en uzun telinin ızgaraya oturan orta noktasında küçük bir global etiket konur.
  const labeled = new Set(sheets.flatMap((s) => s.flags.map((f) => f.net)));
  const autoLabels = new Map();
  const G = 1.27, snap = (v) => Math.round(v / G) * G;
  for (const net of NETS.keys()) {
    if (labeled.has(net)) continue;
    let best = null;
    for (const sh of sheets) for (const w of sh.wires) {
      if (w.net !== net) continue;
      const L = Math.abs(w.a[0] - w.b[0]) + Math.abs(w.a[1] - w.b[1]);
      const score = L * (w.a[1] === w.b[1] ? 1.5 : 1);           // yatay tel tercih
      if (!best || score > best.score) best = { sh, w, score };
    }
    if (!best) {
      // teli olmayan net: iki pin uç uca değiyor (ör. R–LED seri) → etiket temas noktasına, yatay sağa
      const sh = sheets.find((s2) => s2.pins.some((pp) => pp.net === net));
      const pp = sh && sh.pins.find((p2) => p2.net === net);
      if (!pp) continue;
      if (!autoLabels.has(sh.id)) autoLabels.set(sh.id, []);
      autoLabels.get(sh.id).push({ net, x: pp.x, y: pp.y, dir: 'R', kind: 'label', auto: true });
      continue;
    }
    const { sh, w } = best, horiz = w.a[1] === w.b[1];
    const lo = horiz ? Math.min(w.a[0], w.b[0]) : Math.min(w.a[1], w.b[1]), hi = horiz ? Math.max(w.a[0], w.b[0]) : Math.max(w.a[1], w.b[1]);
    const m = Math.min(Math.max(snap((lo + hi) / 2), lo), hi);
    const f = horiz ? { net, x: m, y: w.a[1], dir: 'R', kind: 'label', auto: true } : { net, x: w.a[0], y: m, dir: 'U', kind: 'label', auto: true };
    if (!autoLabels.has(sh.id)) autoLabels.set(sh.id, []);
    autoLabels.get(sh.id).push(f);
  }
  for (const sh of sheets) {
    const [cx, cy] = SHEET_POS[sh.id];
    const ox = MARGIN + cx * (SHEET_W + GAP), oy = MARGIN + cy * (SHEET_H + GAP);
    const X = (x) => n(x + ox), Y = (y) => n(y + oy);
    // çerçeve + başlık
    const rect = (x1, y1, x2, y2, type = 'default', w = 0.25) => body.push(`(polyline (pts (xy ${X(x1)} ${Y(y1)}) (xy ${X(x2)} ${Y(y1)}) (xy ${X(x2)} ${Y(y2)}) (xy ${X(x1)} ${Y(y2)}) (xy ${X(x1)} ${Y(y1)})) ${stroke(w, type)} (uuid ${uid('r')}))`);
    rect(0, 0, SHEET_W, SHEET_H, 'default', 0.35);
    // başlık kutusu: x ≥ SHEET_W−104, y ≥ SHEET_H−28 (şema yerleşimi bu alanı boş bırakır)
    const wrap = (t, n = 68) => { const out = []; let cur = ''; for (const w of String(t).split(' ')) { if ((cur + ' ' + w).trim().length > n) { out.push(cur.trim()); cur = w; } else cur += ' ' + w; } if (cur.trim()) out.push(cur.trim()); return out.slice(0, 3); };
    body.push(`(text ${q(`ETS-2G · ${sh.name}`)} (at ${X(SHEET_W - 102)} ${Y(SHEET_H - 22)} 0) (effects (font (size 3 3) bold) (justify left bottom)) (uuid ${uid('t')}))`);
    wrap(sh.desc).forEach((ln, i) => body.push(`(text ${q(ln)} (at ${X(SHEET_W - 102)} ${Y(SHEET_H - 17.5 + i * 3.4)} 0) (effects (font (size 1.4 1.4)) (justify left bottom)) (uuid ${uid('t')}))`));
    body.push(`(text ${q('ETS-2G rev2 (kullanıcı şeması + düzeltmeler) · Sayfa ' + (sheets.indexOf(sh) + 1) + '/6')} (at ${X(SHEET_W - 102)} ${Y(SHEET_H - 5.5)} 0) (effects (font (size 1.4 1.4)) (justify left bottom)) (uuid ${uid('t')}))`);
    rect(SHEET_W - 104, SHEET_H - 28, SHEET_W - 4, SHEET_H - 3);
    for (const b of sh.boxes) { rect(b.x1, b.y1, b.x2, b.y2, 'dash', 0.2); body.push(`(text ${q(b.title)} (at ${X(b.x1 + 1.2)} ${Y(b.y1 + 2.8)} 0) (effects (font (size 1.6 1.6)) (justify left bottom)) (uuid ${uid('t')}))`); }
    for (const t of sh.texts) body.push(`(text ${q(t.s)} (at ${X(t.x)} ${Y(t.y)} 0) (effects (font (size ${t.size} ${t.size})) (justify left bottom)) (uuid ${uid('t')}))`);
    // telleri tüm iç bağlantı noktalarında böl (pin uçları, tel uçları, bayraklar) → KiCad'de belirsizlik kalmaz
    const flags = [...sh.flags, ...(autoLabels.get(sh.id) || [])];
    const cpts = [...sh.pins.filter((pp) => pp.net).map((pp) => [pp.x, pp.y]), ...sh.wires.flatMap((w) => [w.a, w.b]), ...flags.map((f) => [f.x, f.y])];
    const onIn = (x, y, a, b) => (a[0] === b[0] && Math.abs(x - a[0]) < 1e-6 && y > Math.min(a[1], b[1]) + 1e-6 && y < Math.max(a[1], b[1]) - 1e-6) || (a[1] === b[1] && Math.abs(y - a[1]) < 1e-6 && x > Math.min(a[0], b[0]) + 1e-6 && x < Math.max(a[0], b[0]) - 1e-6);
    const split = [];
    for (const w of sh.wires) {
      const inner = cpts.filter(([x, y]) => onIn(x, y, w.a, w.b));
      const horiz = w.a[1] === w.b[1];
      const pts = [w.a, ...inner, w.b].sort((u, v) => horiz ? (u[0] - v[0]) * Math.sign(w.b[0] - w.a[0] || 1) : (u[1] - v[1]) * Math.sign(w.b[1] - w.a[1] || 1));
      const uniq = pts.filter((pt, i) => i === 0 || Math.abs(pt[0] - pts[i - 1][0]) + Math.abs(pt[1] - pts[i - 1][1]) > 1e-6);
      for (let i = 0; i < uniq.length - 1; i++) split.push({ a: uniq[i], b: uniq[i + 1] });
      if (inner.length) for (const [x, y] of inner) body.push(`(junction (at ${X(x)} ${Y(y)}) (diameter 0) (color 0 0 0 0))`);
    }
    for (const w of split) body.push(`(wire (pts (xy ${X(w.a[0])} ${Y(w.a[1])}) (xy ${X(w.b[0])} ${Y(w.b[1])})) ${stroke(0, 'default')} (uuid ${uid('w')}))`);
    for (const j of sh.junctions) body.push(`(junction (at ${X(j.x)} ${Y(j.y)}) (diameter 0) (color 0 0 0 0))`);
    for (const nc of sh.ncs) body.push(`(no_connect (at ${X(nc.x)} ${Y(nc.y)}) (uuid ${uid('nc')}))`);
    for (const f of flags) {
      if (f.kind === 'power') {
        const P = pw[f.net];
        const ang = P.down ? { D: 0, U: 180, L: 270, R: 90 }[f.dir] : { U: 0, D: 180, L: 90, R: 270 }[f.dir];
        const u = uid('p'), ref = `#PWR${String(pwrN++).padStart(3, '0')}`;
        body.push(`(symbol (lib_id ${q('ETS2G:' + P.nm)}) (at ${X(f.x)} ${Y(f.y)} ${ang}) (unit 1) (in_bom yes) (on_board yes) (uuid ${u})
    (property "Reference" ${q(ref)} (id 0) (at ${X(f.x)} ${Y(f.y)} 0) (effects (font (size 1.27 1.27)) hide))
    (property "Value" ${q(f.net)} (id 1) (at ${X(f.x + (f.dir === 'L' ? -1.6 : f.dir === 'R' ? 1.6 : 0))} ${Y(f.y + (f.dir === 'U' ? -2.6 : f.dir === 'D' ? 3.6 : 0.5))} 0) (effects (font (size 1.2 1.2)) ${f.dir === 'L' ? '(justify right)' : f.dir === 'R' ? '(justify left)' : ''}))
    (property "Footprint" "" (id 2) (at ${X(f.x)} ${Y(f.y)} 0) (effects (font (size 1.27 1.27)) hide))
    (property "Datasheet" "" (id 3) (at ${X(f.x)} ${Y(f.y)} 0) (effects (font (size 1.27 1.27)) hide))
    (pin "1" (uuid ${uid('pp')})))`);
        inst.push(`(path "/${u}" (reference ${q(ref)}) (unit 1) (value ${q(f.net)}) (footprint ""))`);
        flagAt[f.net] ||= [X(f.x), Y(f.y)];
      } else {
        // global etiket: KiCad net adı = tasarım net adı (yerel etiketteki "/" sayfa öneki oluşmaz → PCB eşliği birebir)
        const ang = { R: 0, L: 180, U: 90, D: 270 }[f.dir];
        const just = f.dir === 'L' || f.dir === 'D' ? '(justify right)' : '(justify left)';
        const fs = f.auto ? 1.0 : 1.27;
        body.push(`(global_label ${q(f.net)} (shape passive) (at ${X(f.x)} ${Y(f.y)} ${ang}) (fields_autoplaced) (effects (font (size ${fs} ${fs})) ${just}) (uuid ${uid('l')})
    (property "Intersheet References" "\${INTERSHEET_REFS}" (id 0) (at ${X(f.x)} ${Y(f.y)} 0) (effects (font (size 1.27 1.27)) hide)))`);
      }
    }
    // bileşenler
    for (const p of sh.parts) {
      const c = compByRef[p.ref], s = symbolFor(c.part);
      const ang = (360 - p.rot) % 360;
      const u = uid('s' + c.ref);
      const two = s.pins.length === 2 && LIB[c.part].kind === 'passive';
      let rx, ry, vx, vy, just = '';
      if (two && (p.rot === 90 || p.rot === 270)) { rx = p.x + 1.8; ry = p.y - 0.6; vx = p.x + 1.8; vy = p.y + 1.6; just = '(justify left)'; }
      else if (two) { rx = p.x; ry = p.y - 2.0; vx = p.x; vy = p.y + 2.6; }
      else { const bb = s.bbox; rx = p.x + (s.W ? s.W / 2 : bb.x2) + 0.6; ry = p.y + (s.H ? -s.H / 2 : bb.y1) - 0.8; vx = rx; vy = p.y + (s.H ? s.H / 2 : bb.y2) + 1.8; just = '(justify left)'; }
      body.push(`(symbol (lib_id ${q('ETS2G:' + c.part)}) (at ${X(p.x)} ${Y(p.y)} ${ang}) (unit 1) (in_bom ${/^(TP|H)\d/.test(c.ref) ? 'no' : 'yes'}) (on_board yes)${c.dnp ? ' (dnp yes)' : ''} (uuid ${u})
    (property "Reference" ${q(c.ref)} (id 0) (at ${X(rx)} ${Y(ry)} 0) (effects (font (size 1.27 1.27)) ${just}))
    (property "Value" ${q(c.value)} (id 1) (at ${X(vx)} ${Y(vy)} 0) (effects (font (size 1.1 1.1)) ${just}))
    (property "Footprint" ${q(fpOf(c))} (id 2) (at ${X(p.x)} ${Y(p.y)} 0) (effects (font (size 1.27 1.27)) hide))
    (property "Datasheet" ${q(LIB[c.part].ds || '')} (id 3) (at ${X(p.x)} ${Y(p.y)} 0) (effects (font (size 1.27 1.27)) hide))
    (property "MPN" ${q(c.mpn || '')} (id 4) (at ${X(p.x)} ${Y(p.y)} 0) (effects (font (size 1.27 1.27)) hide))
    (property "Açıklama" ${q(c.desc || '')} (id 5) (at ${X(p.x)} ${Y(p.y)} 0) (effects (font (size 1.27 1.27)) hide))
    ${LIB[c.part].pins.map((pp) => `(pin ${q(pp.num)} (uuid ${uid('pin')}))`).join(' ')})`);
      inst.push(`(path "/${u}" (reference ${q(c.ref)}) (unit 1) (value ${q(c.value)}) (footprint ${q(fpOf(c))}))`);
    }
  }
  // PWR_FLAG: power_in içeren ama power_out sürücüsü olmayan netler
  const needFlag = [...NETS.values()].filter((nt) => (nt.nodes.some((x) => x.type === 'pwr') || POWER_NETS.has(nt.name)) && !nt.nodes.some((x) => x.type === 'pwo')).map((nt) => nt.name);
  for (const net of needFlag) {
    const at = flagAt[net];
    if (!at) { console.warn('PWR_FLAG için güç sembolü bulunamadı:', net); continue; }
    const u = uid('f'), ref = `#FLG${String(flgN++).padStart(2, '0')}`;
    body.push(`(symbol (lib_id "ETS2G:PWR_FLAG") (at ${at[0]} ${at[1]} 0) (unit 1) (in_bom yes) (on_board yes) (uuid ${u})
    (property "Reference" ${q(ref)} (id 0) (at ${at[0]} ${at[1] - 2} 0) (effects (font (size 1.27 1.27)) hide))
    (property "Value" "PWR_FLAG" (id 1) (at ${at[0]} ${at[1] - 4} 0) (effects (font (size 0.8 0.8)) hide))
    (property "Footprint" "" (id 2) (at ${at[0]} ${at[1]} 0) (effects (font (size 1.27 1.27)) hide))
    (property "Datasheet" "" (id 3) (at ${at[0]} ${at[1]} 0) (effects (font (size 1.27 1.27)) hide))
    (pin "1" (uuid ${uid('fp')})))`);
    inst.push(`(path "/${u}" (reference ${q(ref)}) (unit 1) (value "PWR_FLAG") (footprint ""))`);
  }
  const libs = [...parts.map(libSymbol), ...Object.values(pw).map((p) => p.lib), PWR_FLAG_LIB];
  const sch = `(kicad_sch (version 20211123) (generator eeschema)
  (uuid ${uid('root')})
  (paper "User" ${PAGE_W} ${PAGE_H})
  (title_block (title "ETS-2G — 2 GHz Eşdeğer Zamanlı Örnekleme Osiloskobu") (date "2026-12-04") (rev "2.0") (company "ETS-2G")
    (comment 1 "LMH7322 örnekleyici · MC100LVEP14 saat dağıtımı · PIC18F25K22 · MCP4921 12-bit eşik")
    (comment 2 "Kaynak: interaktif tasarım ortamı (localhost) — netlist ile otomatik doğrulanmıştır"))
  (lib_symbols
    ${libs.join('\n    ')}
  )
  ${body.join('\n  ')}
  (sheet_instances (path "/" (page "1")))
  (symbol_instances
    ${inst.join('\n    ')}
  )
)
`;
  // sembol kütüphanesi dosyası + proje kütüphane tablosu (ERC "lib_symbol_issues" uyarılarını giderir)
  const libFile = '(kicad_symbol_lib (version 20211014) (generator ets2g)\n  ' + libs.map((l) => l.replace(/^\(symbol "ETS2G:/, '(symbol "')).join('\n  ') + '\n)\n';
  fs.writeFileSync(path.join(OUT, 'ETS2G.kicad_sym'), libFile, 'utf8');
  fs.writeFileSync(path.join(OUT, 'sym-lib-table'), '(sym_lib_table\n  (lib (name "ETS2G")(type "KiCad")(uri "${KIPRJMOD}/ETS2G.kicad_sym")(options "")(descr "ETS-2G proje sembolleri"))\n)\n', 'utf8');
  const file = path.join(OUT, 'ETS-2G.kicad_sch');
  fs.writeFileSync(file, sch, 'utf8');
  // proje dosyası (KiCad/EasyEDA için yardımcı)
  if (!fs.existsSync(path.join(OUT, 'ETS-2G.kicad_pro'))) fs.writeFileSync(path.join(OUT, 'ETS-2G.kicad_pro'), JSON.stringify({ meta: { filename: 'ETS-2G.kicad_pro', version: 1 }, schematic: { legacy_lib_dir: '', legacy_lib_list: [] }, sheets: [], text_variables: {} }, null, 2));
  // özel footprint kütüphanesi (RF test noktası: hat üstü SMD ped + 2.0 mm'de GND THT ped)
  fs.mkdirSync(path.join(OUT, 'ETS2G.pretty'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'ETS2G.pretty', 'TP_RF_GND.kicad_mod'), `(footprint "TP_RF_GND" (version 20211014) (generator ets2g) (layer "F.Cu")
  (descr "RF olcum noktasi: hat ustu 0.9 mm SMD ped + 2.0 mm uzakta GND THT ped (prob yayi icin)")
  (attr through_hole exclude_from_bom)
  (fp_text reference "REF**" (at 1.8 0) (layer "F.SilkS") (effects (font (size 0.8 0.8) (thickness 0.12))))
  (fp_text value "TP_RF_GND" (at 0 3.6) (layer "F.Fab") (effects (font (size 0.8 0.8) (thickness 0.12))))
  (fp_circle (center 0 2) (end 1.05 2) (layer "F.SilkS") (width 0.12) (fill none))
  (fp_rect (start -1.0 -0.5) (end 1.0 3.0) (layer "F.CrtYd") (width 0.05) (fill none))
  (pad "1" smd rect (at 0 0) (size 0.9 0.9) (layers "F.Cu" "F.Paste" "F.Mask"))
  (pad "2" thru_hole circle (at 0 2) (size 1.5 1.5) (drill 0.8) (layers *.Cu *.Mask) (zone_connect 2))
  (model "\${KIPRJMOD}/ETS2G.3dshapes/TP_RF_GND.step" hide (offset (xyz 0 0 0)) (scale (xyz 1 1 1)) (rotate (xyz 0 0 0)))
)
`, 'utf8');
  // Si53361 QFN-16 (KiCad stok ayak izi, termal vialı): via deliği 0.2 → 0.25 mm (kural: delik ≥ 0.25), via pedleri de dökümüne tam bağlı
  {
    const stock = path.join(KICAD_FP_DIR, 'Package_DFN_QFN.pretty', 'QFN-16-1EP_3x3mm_P0.5mm_EP1.7x1.7mm_ThermalVias.kicad_mod');
    let t = fs.readFileSync(stock, 'utf8');
    const nm = 'QFN-16-1EP_3x3mm_P0.5mm_EP1.7x1.7mm_ThermalVias_D0.25';
    t = t.replace('(footprint "QFN-16-1EP_3x3mm_P0.5mm_EP1.7x1.7mm_ThermalVias"', `(footprint "${nm}"`);
    const n0 = (t.match(/\(drill 0\.2\)/g) || []).length;
    t = t.replace(/\(drill 0\.2\)/g, '(drill 0.25)');
    // EP SMD pedlerinde stokta zaten (zone_connect 2) var; yalnız 4 termal via pedine eklenir
    t = t.replace(/(\(pad "17" thru_hole[^\n]*\n\s*\(at [^\n]*\n\s*\(size [^\n]*\n)/g, (m) => m + '\t\t(zone_connect 2)\n');
    if (n0 !== 4 || (t.match(/zone_connect 2/g) || []).length !== 6) throw new Error('QFN-16 ayak izi beklenen yapıda değil');
    fs.writeFileSync(path.join(OUT, 'ETS2G.pretty', nm + '.kicad_mod'), t, 'utf8');
  }
  // SMA kenar konnektörü — Kinghelm KH-SMA-KE8-G ölçüleri: merkez pin Ø0.95, 4 toprak bacağı 0.9×0.9 (2 üst + 2 alt), merkezler arası 5.1 mm
  fs.writeFileSync(path.join(OUT, 'ETS2G.pretty', 'SMA_EDGE_KH-SMA-KE8.kicad_mod'), `(footprint "SMA_EDGE_KH-SMA-KE8" (version 20211014) (generator ets2g) (layer "F.Cu")
  (descr "SMA disi kart kenari (end-launch), Kinghelm KH-SMA-KE8-G: merkez ped 1.2x3.8, toprak 1.4x3.8 @ +-2.55 mm (ust+alt), 1.6 mm kart. Kart kenari y=-2.25; pedler kenardan 0.35 mm iceride (bakir-kenar 0.3 mm kurali)")
  (attr smd)
  (fp_text reference "REF**" (at 0 3.6) (layer "F.SilkS") (effects (font (size 0.8 0.8) (thickness 0.12))))
  (fp_text value "SMA" (at 0 -9) (layer "F.Fab") (effects (font (size 0.8 0.8) (thickness 0.12))))
  (fp_line (start -3.25 -2.25) (end 3.25 -2.25) (layer "Dwgs.User") (width 0.1))
  (fp_rect (start -3.25 -15.75) (end 3.25 -2.25) (layer "F.Fab") (width 0.1) (fill none))
  (fp_rect (start -3.75 -16.0) (end 3.75 2.75) (layer "F.CrtYd") (width 0.05) (fill none))
  (fp_line (start -3.4 -1.9) (end -3.4 2.4) (layer "F.SilkS") (width 0.12))
  (fp_line (start 3.4 -1.9) (end 3.4 2.4) (layer "F.SilkS") (width 0.12))
  (pad "1" smd rect (at 0 0) (size 1.2 3.8) (layers "F.Cu" "F.Paste" "F.Mask"))
  (pad "2" smd rect (at -2.55 0) (size 1.4 3.8) (layers "F.Cu" "F.Paste" "F.Mask"))
  (pad "2" smd rect (at 2.55 0) (size 1.4 3.8) (layers "F.Cu" "F.Paste" "F.Mask"))
  (pad "2" smd rect (at -2.55 0) (size 1.4 3.8) (layers "B.Cu" "B.Paste" "B.Mask"))
  (pad "2" smd rect (at 2.55 0) (size 1.4 3.8) (layers "B.Cu" "B.Paste" "B.Mask"))
  (model "\${KICAD10_3DMODEL_DIR}/Connector_Coaxial.3dshapes/SMA_Amphenol_132289_EdgeMount.step" (offset (xyz 0 2.25 0)) (scale (xyz 1 1 1)) (rotate (xyz 0 0 0)))
)
`, 'utf8');
  // KCD43-220M (Galaxy) 4.5×4.0 mm: terminal 1.85 mm, aralık 2.1 mm
  fs.writeFileSync(path.join(OUT, 'ETS2G.pretty', 'L_KCD43_4.5x4.0.kicad_mod'), `(footprint "L_KCD43_4.5x4.0" (version 20211014) (generator ets2g) (layer "F.Cu")
  (descr "Galaxy KCD43 guc bobini 4.5x4.0x3.2 mm; alt terminaller 1.85 mm, aralik 2.1 mm")
  (attr smd)
  (fp_text reference "REF**" (at 0 -3.2) (layer "F.SilkS") (effects (font (size 0.8 0.8) (thickness 0.12))))
  (fp_text value "KCD43" (at 0 3.2) (layer "F.Fab") (effects (font (size 0.8 0.8) (thickness 0.12))))
  (fp_rect (start -2.25 -2.0) (end 2.25 2.0) (layer "F.Fab") (width 0.1) (fill none))
  (fp_rect (start -2.9 -2.5) (end 2.9 2.5) (layer "F.CrtYd") (width 0.05) (fill none))
  (fp_line (start -0.6 -2.15) (end 0.6 -2.15) (layer "F.SilkS") (width 0.12))
  (fp_line (start -0.6 2.15) (end 0.6 2.15) (layer "F.SilkS") (width 0.12))
  (pad "1" smd rect (at -2.0 0) (size 1.9 3.8) (layers "F.Cu" "F.Paste" "F.Mask"))
  (pad "2" smd rect (at 2.0 0) (size 1.9 3.8) (layers "F.Cu" "F.Paste" "F.Mask"))
  (model "\${KICAD10_3DMODEL_DIR}/Inductor_SMD.3dshapes/L_Bourns-SRN4018.step" (offset (xyz 0 0 0)) (scale (xyz 1 1 1)) (rotate (xyz 0 0 0)))
)
`, 'utf8');
  fs.writeFileSync(path.join(OUT, 'fp-lib-table'), '(fp_lib_table\n  (lib (name "ETS2G")(type "KiCad")(uri "${KIPRJMOD}/ETS2G.pretty")(options "")(descr "ETS-2G proje footprintleri"))\n)\n', 'utf8');
  return { file, flags: needFlag };
}

if (process.argv[1] && (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('export-kicad.mjs'))) {
  const r = exportKicad();
  console.log('Yazıldı:', r.file, '· PWR_FLAG:', r.flags.join(', '));
}
