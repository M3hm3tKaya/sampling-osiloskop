// KiCad resmi footprint kütüphanesinden kullanılan kılıfların ped/silk/courtyard geometrisini çıkarır
// → public/data/footprints.json  (+ ham .kicad_mod metni, PCB dışa aktarımı için)
import fs from 'node:fs';
import path from 'node:path';
import { parseSexpr, str, find, findAll } from './lib/sexpr.mjs';
import { KICAD_FP_DIR, fpOf } from './lib/fpmap.mjs';
import { COMPONENTS } from '../public/js/design/design.js';

const num = (v) => +str(v);
function arcPts(s, m, e, nseg = 12) {
  // üç noktadan çember
  const [ax, ay] = s, [bx, by] = m, [cx, cy] = e;
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-9) return [s, e];
  const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d;
  const uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;
  const r = Math.hypot(ax - ux, ay - uy);
  let a0 = Math.atan2(ay - uy, ax - ux), am = Math.atan2(by - uy, bx - ux), a1 = Math.atan2(cy - uy, cx - ux);
  // yön: a0 → am → a1
  const norm = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const ccw = norm(am - a0) < norm(a1 - a0);
  let sweep = ccw ? norm(a1 - a0) : -norm(a0 - a1);
  const pts = [];
  for (let i = 0; i <= nseg; i++) { const a = a0 + sweep * i / nseg; pts.push([ux + r * Math.cos(a), uy + r * Math.sin(a)]); }
  return pts;
}

export function readFootprint(name) {
  const [lib, fp] = name.split(':');
  const file = path.join(KICAD_FP_DIR, lib + '.pretty', fp + '.kicad_mod');
  const raw = fs.readFileSync(file, 'utf8');
  const t = parseSexpr(raw);
  const out = { name, pads: [], silk: [], fab: [], crtyd: [], raw };
  const layerOf = (x) => str(find(x, 'layer')?.[1]);
  const widthOf = (x) => num(find(find(x, 'stroke') || [], 'width')?.[1] ?? find(x, 'width')?.[1] ?? 0.12);
  for (const it of t) {
    if (!Array.isArray(it)) continue;
    const kind = it[0];
    if (['fp_line', 'fp_rect', 'fp_circle', 'fp_arc', 'fp_poly'].includes(kind)) {
      const L = layerOf(it);
      const tgt = L === 'F.SilkS' ? out.silk : L === 'F.Fab' ? out.fab : L === 'F.CrtYd' ? out.crtyd : null;
      if (!tgt) continue;
      const P = (k) => { const v = find(it, k); return v ? [num(v[1]), num(v[2])] : null; };
      const w = widthOf(it);
      if (kind === 'fp_line') tgt.push({ pts: [P('start'), P('end')], w });
      else if (kind === 'fp_rect') { const a = P('start'), b = P('end'); tgt.push({ pts: [a, [b[0], a[1]], b, [a[0], b[1]], a], w }); }
      else if (kind === 'fp_circle') { const c = P('center'), e = P('end'); const r = Math.hypot(e[0] - c[0], e[1] - c[1]); tgt.push({ circle: [c[0], c[1], r], w }); }
      else if (kind === 'fp_arc') tgt.push({ pts: arcPts(P('start'), P('mid'), P('end')), w });
      else if (kind === 'fp_poly') { const pts = findAll(find(it, 'pts'), 'xy').map((xy) => [num(xy[1]), num(xy[2])]); tgt.push({ pts: [...pts, pts[0]], w, fill: true }); }
    }
    if (kind === 'pad') {
      const at = find(it, 'at'), size = find(it, 'size'), drill = find(it, 'drill');
      const layers = (find(it, 'layers') || []).slice(1).map(str);
      const pad = {
        num: str(it[1]), type: str(it[2]), shape: str(it[3]),
        x: num(at[1]), y: num(at[2]), rot: at[3] ? num(at[3]) : 0,
        w: num(size[1]), h: num(size[2]),
        rr: find(it, 'roundrect_rratio') ? num(find(it, 'roundrect_rratio')[1]) : 0,
        layers: layers.some((l) => l === '*.Cu' || l === 'F&B.Cu') ? ['F', 'B'] : layers.includes('F.Cu') ? ['F'] : layers.includes('B.Cu') ? ['B'] : [],
      };
      if (drill) {
        const d = drill.slice(1).map(str);
        if (d[0] === 'oval') pad.drill = { w: +d[1], h: +d[2] }; else pad.drill = { w: +d[0], h: +d[0] };
      }
      if (pad.shape === 'custom') { // custom: ana ped + primitifler → sınır kutusu yaklaşımı
        const prims = find(it, 'primitives');
        let x1 = -pad.w / 2, y1 = -pad.h / 2, x2 = pad.w / 2, y2 = pad.h / 2;
        if (prims) for (const pr of prims.slice(1)) {
          const pts = pr[0] === 'gr_poly' ? findAll(find(pr, 'pts'), 'xy').map((xy) => [num(xy[1]), num(xy[2])]) : [];
          for (const [px, py] of pts) { x1 = Math.min(x1, px); y1 = Math.min(y1, py); x2 = Math.max(x2, px); y2 = Math.max(y2, py); }
        }
        pad.x += (x1 + x2) / 2; pad.y += (y1 + y2) / 2; pad.w = x2 - x1; pad.h = y2 - y1; pad.shape = 'rect';
      }
      out.pads.push(pad);
    }
  }
  // courtyard sınır kutusu
  const all = out.crtyd.flatMap((l) => l.pts || [[l.circle[0] - l.circle[2], l.circle[1] - l.circle[2]], [l.circle[0] + l.circle[2], l.circle[1] + l.circle[2]]]);
  const pp = out.pads.flatMap((p) => [[p.x - p.w / 2, p.y - p.h / 2], [p.x + p.w / 2, p.y + p.h / 2]]);
  const src = all.length ? all : pp;
  out.court = { x1: Math.min(...src.map((p) => p[0])), y1: Math.min(...src.map((p) => p[1])), x2: Math.max(...src.map((p) => p[0])), y2: Math.max(...src.map((p) => p[1])) };
  return out;
}

// Özel: RF ölçüm noktası (hat üstü SMD ped + 2.54 mm'de GND THT ped)
function tpRF() {
  return {
    name: 'ETS2G:TP_RF_GND', pads: [
      { num: '1', type: 'smd', shape: 'rect', x: 0, y: 0, rot: 0, w: 0.9, h: 0.9, rr: 0, layers: ['F'] },
      { num: '2', type: 'thru_hole', shape: 'circle', x: 0, y: 2.0, rot: 0, w: 1.5, h: 1.5, rr: 0, layers: ['F', 'B'], drill: { w: 0.8, h: 0.8 } },
    ], silk: [{ circle: [0, 2.0, 1.05], w: 0.12 }], fab: [], crtyd: [], court: { x1: -0.75, y1: -0.75, x2: 0.9, y2: 2.95 }, raw: null,
  };
}

const needed = new Set(COMPONENTS.map(fpOf));
const lib = {};
for (const n of needed) { lib[n] = readFootprint(n); }
lib['ETS2G:TP_RF_GND'] = tpRF();
fs.mkdirSync('public/data', { recursive: true });
const slim = Object.fromEntries(Object.entries(lib).map(([k, v]) => [k, { ...v, raw: undefined }]));
fs.writeFileSync('public/data/footprints.json', JSON.stringify(slim));
fs.writeFileSync('tools/lib/footprints-raw.json', JSON.stringify(Object.fromEntries(Object.entries(lib).map(([k, v]) => [k, v.raw]))));
for (const [k, v] of Object.entries(lib)) console.log(k.padEnd(70), 'ped:', v.pads.length, 'court:', `${(v.court.x2 - v.court.x1).toFixed(2)}×${(v.court.y2 - v.court.y1).toFixed(2)}`);
