// ============================================================================
// 2B sonlu-farklar (FD) elektrostatik alan çözücü — GCPW / microstrip kesiti
// Laplace: ∇·(ε∇V) = 0, yarım alan (x=0 simetri, Neumann), düzgün olmayan ızgara.
// C (dielektrikli) ve C0 (hava) → Z0 = 1/(c·√(C·C0)), εeff = C/C0
// Lehim maskesi (iz üstü ve boşluk içi) desteklenir. Çözücü: Jacobi-ön koşullu CG.
// ============================================================================
const c0 = 299792458, EPS0 = 8.854187817e-12;

function graded(a, b, dmin, growth = 1.15, dmax = Infinity, reverse = false) {
  const L = b - a, pts = [0];
  let d = dmin;
  while (pts[pts.length - 1] + d < L) { pts.push(pts[pts.length - 1] + d); d = Math.min(d * growth, dmax); }
  if (L - pts[pts.length - 1] < 0.3 * d && pts.length > 1) pts[pts.length - 1] = L; else pts.push(L);
  let p = pts;
  if (reverse) p = pts.map((v) => L - v).reverse();
  return p.map((v) => a + v);
}
const uni = (a, b, d) => { const n = Math.max(1, Math.round((b - a) / d)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
const merge = (...arrs) => [...new Set(arrs.flat().map((v) => Math.round(v * 1e9) / 1e9))].sort((p, q) => p - q);

/**
 * @param {object} p  W, S (mm), h, t, er, gcpw (bool), mask: {er, tGap, tTop} | null, fine (mm)
 */
export function solveLine({ W, S = 0.2, h = 1.53, t = 0.035, er = 4.5, gcpw = true, mask = null, fine = 0.01, Xg = 6, Ytop = 6, bottomGnd = true, Ybot = 6 }) {
  // bottomGnd=false: alt bakır düzlem yok (ör. B.Cu'da hattın altından geçen iz → düzlemde yarık); alt yüz havaya açık,
  // en alttaki sınır Ybot uzakta topraklı kutu duvarı. Sonsuz uzun yarık = en kötü durum (gerçek yarık ≈ iz genişliği).
  const e1 = W / 2, e2 = W / 2 + S;
  const x = gcpw ? merge(uni(0, e2 + 0.25, fine), graded(e2 + 0.25, Xg, fine, 1.12, 0.25))
    : merge(uni(0, e1 + 0.25, fine), graded(e1 + 0.25, Xg + 6, fine, 1.12, 0.3));
  const extra = mask ? [h + mask.tGap, h + t + mask.tTop] : [];
  const below = bottomGnd ? [] : graded(-Ybot, 0, fine * 2, 1.15, 0.4, true);
  const y = merge(below, graded(0, h / 2, fine * 2, 1.15, 0.05), graded(h / 2, h, fine, 1.15, 0.05, true), uni(h, h + t, fine), graded(h + t, h + t + Ytop, fine, 1.12, 0.4), extra);
  const nx = x.length, ny = y.length;
  const dx = x.slice(1).map((v, i) => v - x[i]), dy = y.slice(1).map((v, i) => v - y[i]);
  // hücre ε
  const epsCell = (withDiel) => {
    const e = new Float64Array((nx - 1) * (ny - 1));
    for (let i = 0; i < nx - 1; i++) {
      const xc = (x[i] + x[i + 1]) / 2;
      const onCu = xc <= e1 || (gcpw && xc >= e2);
      for (let j = 0; j < ny - 1; j++) {
        const yc = (y[j] + y[j + 1]) / 2;
        let v = 1;
        if (withDiel) {
          if (yc < h && yc > 0) v = er;
          if (mask) {
            if (!onCu && yc > h && yc < h + mask.tGap) v = mask.er;
            if (onCu && yc > h + t && yc < h + t + mask.tTop) v = mask.er;
          }
        }
        e[i * (ny - 1) + j] = v;
      }
    }
    return e;
  };
  // sabit düğümler
  const tol = 1e-9;
  const fixed = new Uint8Array(nx * ny), val = new Float64Array(nx * ny);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const k = i * ny + j;
    if (j === 0) { fixed[k] = 1; continue; }
    const inCu = y[j] >= h - tol && y[j] <= h + t + tol;
    if (inCu && x[i] <= e1 + tol) { fixed[k] = 1; val[k] = 1; }
    else if (gcpw && inCu && x[i] >= e2 - tol) fixed[k] = 1;
  }
  const run = (eps) => {
    // kenar iletkenlikleri
    const cx = new Float64Array((nx - 1) * ny), cy = new Float64Array(nx * (ny - 1));
    for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny; j++) {
      let s = 0;
      if (j > 0) s += eps[i * (ny - 1) + j - 1] * dy[j - 1] / 2;
      if (j < ny - 1) s += eps[i * (ny - 1) + j] * dy[j] / 2;
      cx[i * ny + j] = s / dx[i];
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny - 1; j++) {
      let s = 0;
      if (i > 0) s += eps[(i - 1) * (ny - 1) + j] * dx[i - 1] / 2;
      if (i < nx - 1) s += eps[i * (ny - 1) + j] * dx[i] / 2;
      cy[i * (ny - 1) + j] = s / dy[j];
    }
    const N = nx * ny;
    const diag = new Float64Array(N), b = new Float64Array(N);
    const eachEdge = (fn) => {
      for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny; j++) fn(i * ny + j, (i + 1) * ny + j, cx[i * ny + j]);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny - 1; j++) fn(i * ny + j, i * ny + j + 1, cy[i * (ny - 1) + j]);
    };
    eachEdge((a, c, g) => {
      if (!fixed[a]) { diag[a] += g; if (fixed[c]) b[a] += g * val[c]; }
      if (!fixed[c]) { diag[c] += g; if (fixed[a]) b[c] += g * val[a]; }
    });
    const Ax = (v, out) => {
      for (let k = 0; k < N; k++) out[k] = fixed[k] ? 0 : diag[k] * v[k];
      eachEdge((a, c, g) => {
        if (!fixed[a] && !fixed[c]) { out[a] -= g * v[c]; out[c] -= g * v[a]; }
      });
    };
    // PCG
    const X = new Float64Array(N), r = new Float64Array(N), z = new Float64Array(N), p = new Float64Array(N), q = new Float64Array(N);
    for (let k = 0; k < N; k++) { r[k] = fixed[k] ? 0 : b[k]; z[k] = fixed[k] ? 0 : r[k] / diag[k]; p[k] = z[k]; }
    let rz = 0; for (let k = 0; k < N; k++) rz += r[k] * z[k];
    const r0 = Math.sqrt(rz);
    for (let it = 0; it < 6000; it++) {
      Ax(p, q);
      let pq = 0; for (let k = 0; k < N; k++) pq += p[k] * q[k];
      const a = rz / pq;
      let rr = 0;
      for (let k = 0; k < N; k++) { X[k] += a * p[k]; r[k] -= a * q[k]; rr += r[k] * r[k]; }
      if (Math.sqrt(rr) < 1e-10 * (r0 || 1)) break;
      let rzn = 0; for (let k = 0; k < N; k++) { z[k] = fixed[k] ? 0 : r[k] / diag[k]; rzn += r[k] * z[k]; }
      const beta = rzn / rz; rz = rzn;
      for (let k = 0; k < N; k++) p[k] = z[k] + beta * p[k];
    }
    const V = new Float64Array(N);
    for (let k = 0; k < N; k++) V[k] = fixed[k] ? val[k] : X[k];
    let W2 = 0;
    eachEdge((a, c, g) => { const d = V[a] - V[c]; W2 += g * d * d; });
    return 2 * W2 * EPS0;   // yarım alan → tam
  };
  const C = run(epsCell(true)), C0 = run(epsCell(false));
  return { z0: 1 / (c0 * Math.sqrt(C * C0)), eeff: C / C0, nodes: nx * ny, Cpf: C * 1e12 };
}

/** Hedef empedans için genişlik (sekant/bisection karışımı) */
export function solveWidthFD(target, p) {
  let lo = 0.3, hi = 2.0;
  let zlo = solveLine({ ...p, W: lo }).z0, zhi = solveLine({ ...p, W: hi }).z0;
  for (let i = 0; i < 14; i++) {
    const mid = lo + (hi - lo) * (zlo - target) / (zlo - zhi);
    const m = Math.min(Math.max(mid, lo + 0.02 * (hi - lo)), hi - 0.02 * (hi - lo));
    const zm = solveLine({ ...p, W: m }).z0;
    if (zm > target) { lo = m; zlo = zm; } else { hi = m; zhi = zm; }
    if (hi - lo < 0.004) break;
  }
  return (lo + hi) / 2;
}
