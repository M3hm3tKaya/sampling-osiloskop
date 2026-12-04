// ============================================================================
// Şema sembolleri — nötr geometri (mm, y aşağı). SVG ve KiCad dışa aktarımı ortak.
// Primitifler: {t:'line',pts:[[x,y]...]}, {t:'rect',x1,y1,x2,y2,fill}, {t:'circle',cx,cy,r,fill},
//              {t:'arc',cx,cy,r,a0,a1} (derece, y aşağı), {t:'poly',pts,fill}, {t:'text',x,y,s,size,anchor}
// Pin: {num,name,type,x,y,dir} — (x,y) bağlantı ucu; dir: gövdeden dışarı yön 'L','R','U','D'
// ============================================================================
import { LIB } from './library.js';

export const G = 1.27;           // ızgara
const PL = 2.54;                  // IC pin uzunluğu
const snap = (v) => Math.round(v / G) * G;

// ---------------------------------------------------------------- 2 pinli
function twoPin(body) {
  return (part) => {
    const def = LIB[part];
    const p1 = def.pins[0], p2 = def.pins[1];
    // L pin (−3.81,0), R pin (3.81,0)
    const left = p1.side === 'L' ? p1 : p2, right = p1.side === 'L' ? p2 : p1;
    return {
      w: 7.62, h: 3.0, prims: body,
      pins: [
        { num: left.num, name: left.name, type: left.type, x: -3.81, y: 0, dir: 'L', len: 1.27 },
        { num: right.num, name: right.name, type: right.type, x: 3.81, y: 0, dir: 'R', len: 1.27 },
      ],
      showPinNames: false, showPinNums: false,
    };
  };
}
const leads = (a, b) => [{ t: 'line', pts: [[-3.81, 0], [a, 0]] }, { t: 'line', pts: [[b, 0], [3.81, 0]] }];
const diodeBody = [{ t: 'poly', pts: [[-1.27, -1.27], [-1.27, 1.27], [1.27, 0]], fill: 'outline' }, ...leads(-1.27, 1.27)];

const SHAPES = {
  R: twoPin([{ t: 'rect', x1: -2.54, y1: -1.016, x2: 2.54, y2: 1.016 }, ...leads(-2.54, 2.54)]),
  C: twoPin([{ t: 'line', pts: [[-0.635, -1.524], [-0.635, 1.524]], w: 0.3 }, { t: 'line', pts: [[0.635, -1.524], [0.635, 1.524]], w: 0.3 }, ...leads(-0.635, 0.635)]),
  CP: twoPin([{ t: 'rect', x1: -1.016, y1: -1.524, x2: -0.508, y2: 1.524 }, { t: 'rect', x1: 0.508, y1: -1.524, x2: 1.016, y2: 1.524, fill: 'solid' },
    { t: 'line', pts: [[-2.4, -1.9], [-1.6, -1.9]] }, { t: 'line', pts: [[-2.0, -2.3], [-2.0, -1.5]] }, ...leads(-1.016, 1.016)]),
  L: twoPin([...[-1.905, -0.635, 0.635, 1.905].map((cx) => ({ t: 'arc', cx, cy: 0, r: 0.635, a0: 180, a1: 360 })), ...leads(-2.54, 2.54)]),
  FB: twoPin([{ t: 'rect', x1: -2.032, y1: -0.889, x2: 2.032, y2: 0.889, fill: 'solid' }, ...leads(-2.032, 2.032)]),
  D: twoPin([...diodeBody, { t: 'line', pts: [[1.27, -1.27], [1.27, 1.27]] }]),
  DS: twoPin([...diodeBody, { t: 'line', pts: [[1.778, -0.762], [1.778, -1.27], [1.27, -1.27], [1.27, 1.27], [0.762, 1.27], [0.762, 0.762]] }]),
  TVS: twoPin([...diodeBody, { t: 'line', pts: [[1.778, -1.778], [1.27, -1.27], [1.27, 1.27], [0.762, 1.778]] }]),
  LED: twoPin([...diodeBody, { t: 'line', pts: [[1.27, -1.27], [1.27, 1.27]] },
    { t: 'line', pts: [[-0.3, -1.6], [0.9, -2.8]] }, { t: 'poly', pts: [[0.9, -2.8], [0.35, -2.6], [0.7, -2.25]], fill: 'solid' },
    { t: 'line', pts: [[0.6, -1.6], [1.8, -2.8]] }, { t: 'poly', pts: [[1.8, -2.8], [1.25, -2.6], [1.6, -2.25]], fill: 'solid' }]),
  PTC: twoPin([{ t: 'rect', x1: -2.54, y1: -1.016, x2: 2.54, y2: 1.016 }, { t: 'line', pts: [[-3.2, 1.9], [-2.4, 1.9], [2.4, -1.9]] }, ...leads(-2.54, 2.54)]),
};

// ---------------------------------------------------------------- özel çok pinli
function pinsFrom(part, map) {
  return LIB[part].pins.filter((p) => map[p.num]).map((p) => ({ num: p.num, name: p.name, type: p.type, ...map[p.num] }));
}
const SPECIAL = {
  SMA: (part) => ({
    prims: [{ t: 'circle', cx: 0, cy: 0, r: 2.54 }, { t: 'circle', cx: 0, cy: 0, r: 0.635, fill: 'solid' }, { t: 'line', pts: [[0.635, 0], [5.08, 0]] }, { t: 'line', pts: [[0, 2.54], [0, 5.08]] },
      { t: 'arc', cx: 0, cy: 0, r: 1.6, a0: 200, a1: 340 }],
    pins: pinsFrom(part, { 1: { x: 5.08, y: 0, dir: 'R', len: 2.54 }, 2: { x: 0, y: 5.08, dir: 'D', len: 2.54 } }), showPinNames: false,
  }),
  DCJACK: (part) => ({
    prims: [{ t: 'rect', x1: -5.08, y1: -3.81, x2: 1.27, y2: 3.81 }, { t: 'rect', x1: -4.2, y1: -1.0, x2: -1.3, y2: 1.0, fill: 'solid' }, { t: 'line', pts: [[-1.3, 0], [0, 0]] }],
    pins: pinsFrom(part, { 1: { x: 3.81, y: -2.54, dir: 'R', len: 2.54 }, 2: { x: 3.81, y: 0, dir: 'R', len: 2.54 }, 3: { x: 3.81, y: 2.54, dir: 'R', len: 2.54 } }), showPinNames: true,
  }),
  TP2: (part) => ({
    prims: [{ t: 'circle', cx: 0, cy: 0, r: 0.889 }, { t: 'circle', cx: 0, cy: 2.54, r: 0.889 }, { t: 'line', pts: [[-0.889, 0], [-2.54, 0]] }, { t: 'line', pts: [[0, 3.429], [0, 5.08]] },
      { t: 'text', x: 1.4, y: 0.45, s: 'S', size: 0.9 }, { t: 'text', x: 1.4, y: 3.0, s: 'G', size: 0.9 }],
    pins: pinsFrom(part, { 1: { x: -2.54, y: 0, dir: 'L', len: 0 }, 2: { x: 0, y: 5.08, dir: 'D', len: 0 } }), showPinNames: false,
  }),
  MH: (part) => ({
    prims: [{ t: 'circle', cx: 0, cy: 0, r: 1.905 }, { t: 'circle', cx: 0, cy: 0, r: 0.8 }, { t: 'line', pts: [[0, 1.905], [0, 3.81]] }],
    pins: pinsFrom(part, { 1: { x: 0, y: 3.81, dir: 'D', len: 0 } }), showPinNames: false,
  }),
  SW: (part) => ({
    prims: [{ t: 'circle', cx: -2.54, cy: 0, r: 0.5 }, { t: 'circle', cx: 2.54, cy: 0, r: 0.5 }, { t: 'line', pts: [[-2.54, -1.27], [2.54, -1.27]] }, { t: 'line', pts: [[0, -1.27], [0, -2.8]] }, { t: 'line', pts: [[-1, -2.8], [1, -2.8]] },
      { t: 'line', pts: [[-5.08, 0], [-3.04, 0]] }, { t: 'line', pts: [[3.04, 0], [5.08, 0]] }],
    pins: pinsFrom(part, { 1: { x: -5.08, y: 0, dir: 'L', len: 0 }, 2: { x: 5.08, y: 0, dir: 'R', len: 0 } }), showPinNames: false,
  }),
  ENC: (part) => ({
    prims: [{ t: 'rect', x1: -5.08, y1: -5.08, x2: 5.08, y2: 5.08 }, { t: 'circle', cx: 0, cy: 0, r: 2.2 }, { t: 'arc', cx: 0, cy: 0, r: 3.3, a0: 200, a1: 330 }],
    pins: pinsFrom(part, { A: { x: 7.62, y: -2.54, dir: 'R', len: 2.54 }, C: { x: 7.62, y: 0, dir: 'R', len: 2.54 }, B: { x: 7.62, y: 2.54, dir: 'R', len: 2.54 }, S1: { x: -7.62, y: -1.27, dir: 'L', len: 2.54 }, S2: { x: -7.62, y: 1.27, dir: 'L', len: 2.54 } }), showPinNames: true,
  }),
  XTAL4: (part) => ({
    prims: [{ t: 'rect', x1: -1.016, y1: -1.905, x2: 1.016, y2: 1.905 }, { t: 'line', pts: [[-1.778, -1.524], [-1.778, 1.524]] }, { t: 'line', pts: [[1.778, -1.524], [1.778, 1.524]] },
      { t: 'line', pts: [[-5.08, 0], [-1.778, 0]] }, { t: 'line', pts: [[1.778, 0], [5.08, 0]] },
      { t: 'rect', x1: -3.0, y1: -2.8, x2: 3.0, y2: 2.8, dash: true }, { t: 'line', pts: [[-2.54, 2.8], [-2.54, 5.08]] }, { t: 'line', pts: [[2.54, 2.8], [2.54, 5.08]] }],
    pins: pinsFrom(part, { 1: { x: -5.08, y: 0, dir: 'L', len: 0 }, 3: { x: 5.08, y: 0, dir: 'R', len: 0 }, 2: { x: -2.54, y: 5.08, dir: 'D', len: 0 }, 4: { x: 2.54, y: 5.08, dir: 'D', len: 0 } }), showPinNames: false,
  }),
  BAT54S: (part) => ({
    prims: [
      { t: 'poly', pts: [[-1.27, -2.0], [1.27, -2.0], [0, -4.3]], fill: 'outline' }, { t: 'line', pts: [[-1.27, -4.3], [1.27, -4.3]] },
      { t: 'poly', pts: [[-1.27, 3.8], [1.27, 3.8], [0, 1.5]], fill: 'outline' }, { t: 'line', pts: [[-1.27, 1.5], [1.27, 1.5]] },
      { t: 'line', pts: [[0, -7.62], [0, -4.3]] }, { t: 'line', pts: [[0, -2.0], [0, 1.5]] }, { t: 'line', pts: [[0, 3.8], [0, 7.62]] }, { t: 'line', pts: [[-5.08, 0], [0, 0]] },
      { t: 'circle', cx: 0, cy: 0, r: 0.35, fill: 'solid' }],
    pins: pinsFrom(part, { 2: { x: 0, y: -7.62, dir: 'U', len: 0 }, 1: { x: 0, y: 7.62, dir: 'D', len: 0 }, 3: { x: -5.08, y: 0, dir: 'L', len: 0 } }), showPinNames: false,
  }),
  OPAMP: (part) => ({
    prims: [{ t: 'poly', pts: [[-5.08, -5.08], [-5.08, 5.08], [5.08, 0]], fill: 'bg' }, { t: 'text', x: -4.2, y: -2.1, s: '−', size: 1.6 }, { t: 'text', x: -4.2, y: 3.1, s: '+', size: 1.6 }],
    pins: pinsFrom(part, { 2: { x: -7.62, y: -2.54, dir: 'L', len: 2.54 }, 3: { x: -7.62, y: 2.54, dir: 'L', len: 2.54 }, 6: { x: 7.62, y: 0, dir: 'R', len: 2.54 }, 7: { x: 0, y: -5.08, dir: 'U', len: 2.54 }, 4: { x: 0, y: 5.08, dir: 'D', len: 2.54 } }),
    hidden: ['1', '5', '8'], showPinNames: false, showPinNums: true,
  }),
  BUF: (part, inv = false) => ({
    prims: [{ t: 'poly', pts: [[-3.81, -3.81], [-3.81, 3.81], [3.81, 0]], fill: 'bg' }, ...(inv ? [{ t: 'circle', cx: 4.445, cy: 0, r: 0.635 }] : []),
      { t: 'poly', pts: [[-2.9, 1.0], [-1.6, 1.0], [-1.8, -1.0], [-0.5, -1.0]], fill: 'none' }],
    pins: pinsFrom(part, { 2: { x: -6.35, y: 0, dir: 'L', len: 2.54 }, 4: { x: inv ? 7.62 : 6.35, y: 0, dir: 'R', len: inv ? 2.54 : 2.54 }, 5: { x: -1.27, y: -5.08, dir: 'U', len: 2.54 }, 3: { x: -1.27, y: 5.08, dir: 'D', len: 2.54 } }),
    hidden: ['1'], showPinNames: false, showPinNums: true,
  }),
};
SPECIAL.INV = (part) => SPECIAL.BUF(part, true);
SPECIAL.POT = (part) => ({
  prims: [{ t: 'rect', x1: -2.54, y1: -1.016, x2: 2.54, y2: 1.016 }, { t: 'line', pts: [[-3.81, 0], [-2.54, 0]] }, { t: 'line', pts: [[2.54, 0], [3.81, 0]] },
    { t: 'line', pts: [[0, 3.81], [0, 1.4]] }, { t: 'poly', pts: [[0, 1.016], [-0.6, 2.0], [0.6, 2.0]], fill: 'solid' }],
  pins: pinsFrom(part, { 1: { x: -3.81, y: 0, dir: 'L', len: 0 }, 3: { x: 3.81, y: 0, dir: 'R', len: 0 }, 2: { x: 0, y: 3.81, dir: 'D', len: 0 } }), showPinNames: false,
});
SPECIAL.HDR = (part) => {
  const n = LIB[part].pins.length;
  const map = {};
  LIB[part].pins.forEach((p, i) => { map[p.num] = { x: -5.08, y: i * 2.54, dir: 'L', len: 2.54 }; });
  return { prims: [{ t: 'rect', x1: -2.54, y1: -1.27, x2: 2.54, y2: (n - 1) * 2.54 + 1.27 }], pins: pinsFrom(part, map), showPinNames: false, showPinNums: true };
};

// ---------------------------------------------------------------- kutu IC üreteci
// Pin sırası özelleştirmeleri (null = boşluk)
export const ORDER = {
  LMH7322: { L: ['7', '8', null, '2', '3', null, '6', '9', null, '11', '12', '17', '16', '13', '10'], R: ['23', '24', null, '20', '19'], T: ['5', '14', '1', '22', '18', '21'], B: ['4', '15', '25'] },
  SI53361: { L: ['5', '7', null, '8', '6'], R: ['3', '2', '16', '15', '14', '13', '11', '10'], T: ['4', '12'], B: ['1', '9', '17'] },
  SY100EP195: { L: ['4', '5', null, '23', '25', '26', '27', '29', '30', '31', '32', '1', '2', '3', null, '10', '11', '12', '16'], R: ['21', '20', null, '15', '14', null, '6', '7', '8', '17'], T: ['13', '18', '19', '22'], B: ['9', '24', '28'] },
  PIC16F1939: { L: ['18', null, '30', '31', null, '19', '20', '21', '22', '23', '24', null, '25', '26', '27', null, '32', '35', '36', '37', '42', '43', '44', '1'], R: ['8', '9', '10', '11', '14', '15', '16', '17', null, '38', '39', '40', '41', '2', '3', '4', '5'], T: ['7', '28'], B: ['6', '29'] },
  MCP4921: { L: ['2', '3', '4', '5'], R: ['8', null, '6'], T: ['1'], B: ['7'] },
  MCP1501: { L: ['1', '3'], R: ['7', '8'], T: [], B: ['2', '4', '5', '6'] },
  LM2596ADJ: { L: ['1', null, '5'], R: ['2', null, '4'], T: [], B: ['3'] },
};
function boxIC(part, symName) {
  const def = LIB[part];
  const ord = ORDER[part] || {};
  const side = (s) => ord[s] || def.pins.filter((p) => p.side === s && p.type !== 'nc').map((p) => p.num);
  const L = side('L'), R = side('R'), T = side('T'), B = side('B');
  const byNum = Object.fromEntries(def.pins.map((p) => [p.num, p]));
  const nm = (n) => (n && byNum[n] ? byNum[n].name : '');
  const wL = Math.max(0, ...L.map((n) => nm(n).length)), wR = Math.max(0, ...R.map((n) => nm(n).length));
  const cw = 0.78; // karakter genişliği (1.27 mm yazı)
  let W = Math.max((wL + wR) * cw + 4.0, (Math.max(T.length, B.length) + 1) * 2.54, 7.62);
  W = Math.ceil(W / 2.54) * 2.54;
  // üst/alt pin isimleri dikey yazılır → köşelerdeki yatay isimlerle çakışmasın diye pay
  const vt = Math.max(0, ...T.map((n) => nm(n).length)), vb = Math.max(0, ...B.map((n) => nm(n).length));
  const padT = T.length ? Math.max(2.54, Math.ceil((vt * cw + 1.4) / 2.54) * 2.54) : 2.54;
  const padB = B.length ? Math.max(2.54, Math.ceil((vb * cw + 1.4) / 2.54) * 2.54) : 2.54;
  const nSide = Math.max(L.length, R.length, 1);
  let H = padT + (nSide - 1) * 2.54 + padB;
  const pins = [];
  const y0 = -H / 2 + padT;
  L.forEach((n, i) => { if (n) pins.push({ ...byNum[n], x: -W / 2 - PL, y: snap(y0 + i * 2.54), dir: 'L', len: PL }); });
  R.forEach((n, i) => { if (n) pins.push({ ...byNum[n], x: W / 2 + PL, y: snap(y0 + i * 2.54), dir: 'R', len: PL }); });
  const x0T = -((T.length - 1) * 2.54) / 2, x0B = -((B.length - 1) * 2.54) / 2;
  T.forEach((n, i) => { if (n) pins.push({ ...byNum[n], x: snap(x0T + i * 2.54), y: -H / 2 - PL, dir: 'U', len: PL }); });
  B.forEach((n, i) => { if (n) pins.push({ ...byNum[n], x: snap(x0B + i * 2.54), y: H / 2 + PL, dir: 'D', len: PL }); });
  const hidden = def.pins.filter((p) => !pins.find((q) => q.num === p.num)).map((p) => p.num);
  return { prims: [{ t: 'rect', x1: -W / 2, y1: -H / 2, x2: W / 2, y2: H / 2, fill: 'bg' }], pins, hidden, showPinNames: true, showPinNums: true, W, H };
}

const cache = new Map();
/** Parça için sembol (yerel koordinat) */
export function symbolFor(part) {
  if (cache.has(part)) return cache.get(part);
  const def = LIB[part];
  let s;
  if (SHAPES[def.symbol]) s = SHAPES[def.symbol](part);
  else if (SPECIAL[def.symbol]) s = SPECIAL[def.symbol](part);
  else s = boxIC(part, def.symbol);
  s.hidden = s.hidden || [];
  // gizli (NC tipli) pinler sembolde yer almaz ama listede tutulur (KiCad dışa aktarımı için)
  s.hiddenPins = def.pins.filter((p) => s.hidden.includes(p.num)).map((p) => ({ num: p.num, name: p.name, type: p.type }));
  // sınır kutusu
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  const ext = (x, y) => { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y); };
  for (const p of s.prims) {
    if (p.pts) p.pts.forEach(([x, y]) => ext(x, y));
    if (p.t === 'rect') { ext(p.x1, p.y1); ext(p.x2, p.y2); }
    if (p.t === 'circle' || p.t === 'arc') { ext(p.cx - p.r, p.cy - p.r); ext(p.cx + p.r, p.cy + p.r); }
  }
  s.pins.forEach((p) => ext(p.x, p.y));
  s.bbox = { x1, y1, x2, y2 };
  cache.set(part, s);
  return s;
}

// ---------------------------------------------------------------- dönüşüm
/** rot: 0/90/180/270 (ekranda saat yönü), mirror: x aynalama */
export function xf(x, y, rot = 0, mirror = false) {
  if (mirror) x = -x;
  switch (((rot % 360) + 360) % 360) {
    case 90: return [-y, x];
    case 180: return [-x, -y];
    case 270: return [y, -x];
    default: return [x, y];
  }
}
const DIRS = ['R', 'D', 'L', 'U'];
export function xfDir(d, rot = 0, mirror = false) {
  if (mirror) d = d === 'L' ? 'R' : d === 'R' ? 'L' : d;
  const i = DIRS.indexOf(d);
  return DIRS[(i + Math.round(rot / 90)) % 4];
}
export const DIRV = { R: [1, 0], L: [-1, 0], U: [0, -1], D: [0, 1] };
