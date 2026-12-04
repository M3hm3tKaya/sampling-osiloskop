// Şema yerleşim kontrolü: hatalar + gövde çakışmaları + etiket çakışmaları
import { buildSchematic } from '../public/js/design/schematic.js';
import { symbolFor, xf } from '../public/js/design/symbols.js';
import { compByRef } from '../public/js/design/design.js';
const { sheets, errors } = buildSchematic();
for (const e of errors) console.log('HATA:', e);
let issues = 0;
const bodyBox = (p) => {
  const s = symbolFor(compByRef[p.ref].part);
  // gövde: pin uçlarını hariç tutmak için primitif kutusu
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const q of s.prims) {
    const pts = q.pts || (q.t === 'rect' ? [[q.x1, q.y1], [q.x2, q.y2]] : q.t === 'circle' || q.t === 'arc' ? [[q.cx - q.r, q.cy - q.r], [q.cx + q.r, q.cy + q.r]] : q.t === 'text' ? [[q.x, q.y]] : []);
    for (const [x, y] of pts) { const [a, b] = xf(x, y, p.rot, p.mirror); x1 = Math.min(x1, a); y1 = Math.min(y1, b); x2 = Math.max(x2, a); y2 = Math.max(y2, b); }
  }
  return { x1: p.x + x1, y1: p.y + y1, x2: p.x + x2, y2: p.y + y2, ref: p.ref };
};
const ov = (a, b, m = 0.3) => a.x1 < b.x2 - m && b.x1 < a.x2 - m && a.y1 < b.y2 - m && b.y1 < a.y2 - m;
for (const sh of sheets) {
  const boxes = sh.parts.map(bodyBox);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (ov(boxes[i], boxes[j])) { issues++; console.log(`${sh.id}: GÖVDE ÇAKIŞMA ${boxes[i].ref} × ${boxes[j].ref}`); }
  // etiket kutuları
  const fb = sh.flags.map((f) => {
    const L = (f.kind === 'power' ? 4 : f.net.length * 1.0 + 1.5), H = 2.2;
    let b;
    if (f.kind === 'power') {
      const gnd = f.net === 'GND', T = gnd ? 2.8 : 1.6 + f.net.length * 0.95;
      b = f.dir === 'U' ? { x1: f.x - (gnd ? 1.3 : T / 2), x2: f.x + (gnd ? 1.3 : T / 2), y1: f.y - (gnd ? 2.8 : 3.6), y2: f.y }
        : f.dir === 'D' ? { x1: f.x - (gnd ? 1.3 : T / 2), x2: f.x + (gnd ? 1.3 : T / 2), y1: f.y, y2: f.y + (gnd ? 2.8 : 3.6) }
        : f.dir === 'L' ? { x1: f.x - T, x2: f.x, y1: f.y - 1.1, y2: f.y + 1.1 } : { x1: f.x, x2: f.x + T, y1: f.y - 1.1, y2: f.y + 1.1 };
    }
    else b = f.dir === 'L' ? { x1: f.x - L, x2: f.x, y1: f.y - H / 2, y2: f.y + H / 2 } : f.dir === 'R' ? { x1: f.x, x2: f.x + L, y1: f.y - H / 2, y2: f.y + H / 2 } : f.dir === 'U' ? { x1: f.x - L / 2, x2: f.x + L / 2, y1: f.y - H - 0.5, y2: f.y } : { x1: f.x - L / 2, x2: f.x + L / 2, y1: f.y, y2: f.y + H + 0.5 };
    return { ...b, ref: `[${f.net}@${f.x},${f.y}]` };
  });
  for (const f of fb) for (const b of boxes) if (ov(f, b, 0.2)) { issues++; console.log(`${sh.id}: ETİKET-GÖVDE ${f.ref} × ${b.ref}`); }
  for (let i = 0; i < fb.length; i++) for (let j = i + 1; j < fb.length; j++) if (ov(fb[i], fb[j], 0.2)) { issues++; console.log(`${sh.id}: ETİKET-ETİKET ${fb[i].ref} × ${fb[j].ref}`); }
  console.log(`${sh.id}: ${sh.parts.length} parça, ${sh.wires.length} tel, ${sh.flags.length} etiket/sembol, ${sh.junctions.length} bağlantı noktası, ${sh.ncs.length} NC`);
}
console.log(errors.length ? `${errors.length} HATA` : 'Bağlantı hatası yok', '·', issues, 'yerleşim sorunu');
