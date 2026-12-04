// PCB geometri yardımcıları (KiCad dönüş kuralı: pozitif açı = ekranda saat yönünün tersi, y aşağı)
export const rotPt = (x, y, deg) => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const r = (v) => Math.round(v * 1e6) / 1e6;
  return [r(x * c + y * s), r(-x * s + y * c)];
};
/** footprint + yerleşim → mutlak pedler */
export function placePads(comp, fp, place) {
  const out = [];
  for (const p of fp.pads) {
    if (!p.layers.length) continue;  // yalnız pasta pedleri
    const [dx, dy] = rotPt(p.x, p.y, place.rot);
    const rot = ((p.rot + place.rot) % 360 + 360) % 360;
    const swap = Math.round(rot / 90) % 2 === 1;
    out.push({
      ref: comp.ref, num: p.num, net: comp.pins[p.num] ?? null,
      x: +(place.x + dx).toFixed(4), y: +(place.y + dy).toFixed(4),
      w: swap ? p.h : p.w, h: swap ? p.w : p.h, shape: p.shape, rr: p.rr, layers: p.layers,
      drill: p.drill ? (swap ? { w: p.drill.h, h: p.drill.w } : p.drill) : null, type: p.type,
    });
  }
  return out;
}
export function xfLines(lines, place) {
  return lines.map((l) => l.circle ? { circle: [...rotPt(l.circle[0], l.circle[1], place.rot).map((v, i) => v + (i ? place.y : place.x)), l.circle[2]], w: l.w }
    : { pts: l.pts.map(([x, y]) => { const [a, b] = rotPt(x, y, place.rot); return [+(place.x + a).toFixed(4), +(place.y + b).toFixed(4)]; }), w: l.w, fill: l.fill });
}
export function xfBox(b, place) {
  const pts = [[b.x1, b.y1], [b.x2, b.y1], [b.x2, b.y2], [b.x1, b.y2]].map(([x, y]) => rotPt(x, y, place.rot));
  return { x1: place.x + Math.min(...pts.map((p) => p[0])), y1: place.y + Math.min(...pts.map((p) => p[1])), x2: place.x + Math.max(...pts.map((p) => p[0])), y2: place.y + Math.max(...pts.map((p) => p[1])) };
}
/** pedin noktaya uzaklığı (dikdörtgen/oval yaklaşımı) */
export function padDist(p, x, y) {
  const dx = Math.max(Math.abs(x - p.x) - p.w / 2, 0), dy = Math.max(Math.abs(y - p.y) - p.h / 2, 0);
  if (p.shape === 'circle' || p.shape === 'oval') {
    const r = Math.min(p.w, p.h) / 2;
    const hx = Math.max(p.w / 2 - r, 0), hy = Math.max(p.h / 2 - r, 0);
    const ex = Math.max(Math.abs(x - p.x) - hx, 0), ey = Math.max(Math.abs(y - p.y) - hy, 0);
    return Math.max(Math.hypot(ex, ey) - r, 0);
  }
  return Math.hypot(dx, dy);
}
/** nokta–doğru parçası uzaklığı */
export function segDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const L = vx * vx + vy * vy;
  let t = L ? ((px - ax) * vx + (py - ay) * vy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}
/** iki doğru parçası arası en kısa uzaklık */
export function segSeg(a1, a2, b1, b2) {
  const inter = (p, q, r, s) => {
    const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
    if (Math.abs(d) < 1e-12) return false;
    const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d;
    const u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  };
  if (inter(a1, a2, b1, b2)) return 0;
  return Math.min(segDist(a1[0], a1[1], b1[0], b1[1], b2[0], b2[1]), segDist(a2[0], a2[1], b1[0], b1[1], b2[0], b2[1]),
    segDist(b1[0], b1[1], a1[0], a1[1], a2[0], a2[1]), segDist(b2[0], b2[1], a1[0], a1[1], a2[0], a2[1]));
}
/** doğru parçası – ped (dikdörtgen) uzaklığı: örneklemeli + kesin uç kontrolü */
export function segPadDist(a, b, p) {
  // dikdörtgeni 4 kenar parçası olarak ele al (yuvarlak/oval için yaklaşık)
  if (p.shape === 'circle' || (p.shape === 'oval')) {
    const r = Math.min(p.w, p.h) / 2;
    const hx = Math.max(p.w / 2 - r, 0), hy = Math.max(p.h / 2 - r, 0);
    return Math.max(segSeg(a, b, [p.x - hx, p.y - hy], [p.x + hx, p.y + hy]) - r, 0);
  }
  const x1 = p.x - p.w / 2, x2 = p.x + p.w / 2, y1 = p.y - p.h / 2, y2 = p.y + p.h / 2;
  const inside = (q) => q[0] >= x1 && q[0] <= x2 && q[1] >= y1 && q[1] <= y2;
  if (inside(a) || inside(b)) return 0;
  return Math.min(segSeg(a, b, [x1, y1], [x2, y1]), segSeg(a, b, [x2, y1], [x2, y2]), segSeg(a, b, [x2, y2], [x1, y2]), segSeg(a, b, [x1, y2], [x1, y1]));
}
export function padPadDist(p, q) {
  if (p.shape !== 'circle' && q.shape !== 'circle') {
    const dx = Math.max(Math.abs(p.x - q.x) - (p.w + q.w) / 2, 0), dy = Math.max(Math.abs(p.y - q.y) - (p.h + q.h) / 2, 0);
    return Math.hypot(dx, dy);
  }
  const rp = p.shape === 'circle' ? p.w / 2 : 0, rq = q.shape === 'circle' ? q.w / 2 : 0;
  if (rp && rq) return Math.max(Math.hypot(p.x - q.x, p.y - q.y) - rp - rq, 0);
  const c = rp ? p : q, r = rp ? q : p;
  return Math.max(padDist(r, c.x, c.y) - c.w / 2, 0);
}
