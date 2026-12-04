// Basit tuval çizgi grafiği (log/lin eksen, çoklu seri)
export function lineChart(canvas, { series, xlog = false, ylog = false, xlabel = '', ylabel = '', xfmt = (v) => v, yfmt = (v) => v, ymin, ymax, xmin, xmax, marks = [] }) {
  const dpr = devicePixelRatio || 1, W = canvas.clientWidth || 600, H = canvas.clientHeight || 240;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0a0f15'; ctx.fillRect(0, 0, W, H);
  const pl = 58, pr = 14, pt = 12, pb = 34, w = W - pl - pr, h = H - pt - pb;
  const all = series.flatMap((s) => s.pts);
  const xs = all.map((p) => p[0]).filter(isFinite), ys = all.map((p) => p[1]).filter(isFinite);
  let x0 = xmin ?? Math.min(...xs), x1 = xmax ?? Math.max(...xs), y0 = ymin ?? Math.min(...ys), y1 = ymax ?? Math.max(...ys);
  if (y1 === y0) { y1 += 1; y0 -= 1; }
  if (ymin == null && ymax == null && !ylog) { const p = (y1 - y0) * 0.08; y0 -= p; y1 += p; }
  const tx = (v) => (xlog ? (Math.log10(v) - Math.log10(x0)) / (Math.log10(x1) - Math.log10(x0)) : (v - x0) / (x1 - x0));
  const ty = (v) => (ylog ? (Math.log10(v) - Math.log10(y0)) / (Math.log10(y1) - Math.log10(y0)) : (v - y0) / (y1 - y0));
  const X = (v) => pl + tx(v) * w, Y = (v) => pt + h - ty(v) * h;
  ctx.strokeStyle = '#1a2530'; ctx.lineWidth = 1; ctx.font = '11px Cascadia Code, Consolas, monospace'; ctx.fillStyle = '#6b7d90';
  const ticks = (a, b, log) => {
    if (log) { const out = []; for (let e = Math.floor(Math.log10(a)); e <= Math.ceil(Math.log10(b)); e++) for (const m of [1, 2, 5]) { const v = m * 10 ** e; if (v >= a * 0.999 && v <= b * 1.001) out.push(v); } return out; }
    const span = b - a, st = 10 ** Math.floor(Math.log10(span / 5)); const step = [1, 2, 5, 10].map((m) => m * st).find((s) => span / s <= 7) || st * 10;
    const out = []; for (let v = Math.ceil(a / step) * step; v <= b + 1e-12; v += step) out.push(+v.toPrecision(12)); return out;
  };
  for (const v of ticks(x0, x1, xlog)) { const x = X(v); ctx.beginPath(); ctx.moveTo(x, pt); ctx.lineTo(x, pt + h); ctx.stroke(); ctx.textAlign = 'center'; ctx.fillText(xfmt(v), x, pt + h + 15); }
  for (const v of ticks(y0, y1, ylog)) { const y = Y(v); ctx.beginPath(); ctx.moveTo(pl, y); ctx.lineTo(pl + w, y); ctx.stroke(); ctx.textAlign = 'right'; ctx.fillText(yfmt(v), pl - 6, y + 4); }
  ctx.textAlign = 'center'; ctx.fillStyle = '#8293a5'; ctx.fillText(xlabel, pl + w / 2, H - 4);
  ctx.save(); ctx.translate(12, pt + h / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(ylabel, 0, 0); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(pl, pt, w, h); ctx.clip();
  for (const s of series) {
    ctx.strokeStyle = s.color; ctx.lineWidth = s.width || 2; if (s.dash) ctx.setLineDash(s.dash); else ctx.setLineDash([]);
    ctx.beginPath(); let m = false;
    for (const [x, y] of s.pts) { if (!isFinite(y) || !isFinite(x)) { m = false; continue; } m ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); m = true; }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const mk of marks) {
    ctx.strokeStyle = mk.color || '#ff5aa0'; ctx.setLineDash([4, 4]);
    if (mk.x != null) { ctx.beginPath(); ctx.moveTo(X(mk.x), pt); ctx.lineTo(X(mk.x), pt + h); ctx.stroke(); }
    if (mk.y != null) { ctx.beginPath(); ctx.moveTo(pl, Y(mk.y)); ctx.lineTo(pl + w, Y(mk.y)); ctx.stroke(); }
    ctx.setLineDash([]); ctx.fillStyle = mk.color || '#ff5aa0'; ctx.textAlign = 'left';
    if (mk.label) ctx.fillText(mk.label, (mk.x != null ? X(mk.x) : pl) + 5, (mk.y != null ? Y(mk.y) : pt) + 12);
  }
  ctx.restore();
}
export const legend = (items) => `<div class="legend">${items.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</div>`;
