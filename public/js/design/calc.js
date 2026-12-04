// ============================================================================
// ETS-2G — Mühendislik hesap motoru (tarayıcı + Node ortak modül, DOM yok)
// Tüm birimler SI değilse fonksiyon adında/yorumda belirtilmiştir.
// ============================================================================

export const C0 = 299792458;            // ışık hızı m/s
export const ETA0 = 376.730313668;      // boşluk empedansı Ω
export const RHO_CU = 1.72e-8;          // bakır özdirenci Ω·m (20 °C)
export const ALPHA_CU = 0.00393;        // bakır sıcaklık katsayısı 1/°C

// ---------------------------------------------------------------- yardımcılar
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const db20 = (x) => 20 * Math.log10(Math.abs(x));
export const db10 = (x) => 10 * Math.log10(Math.abs(x));
export const par = (...r) => 1 / r.reduce((s, x) => s + 1 / x, 0);

/** Sayıyı mühendislik önekiyle biçimlendirir: fmt(4.7e-9,'F') → "4.7 nF" */
export function fmt(v, unit = '', digits = 3) {
  if (v === 0) return `0 ${unit}`.trim();
  if (!isFinite(v)) return `${v} ${unit}`;
  const P = [[1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p'], [1e-15, 'f']];
  const a = Math.abs(v);
  for (const [m, p] of P) if (a >= m * 0.9995) return `${+(v / m).toPrecision(digits)} ${p}${unit}`.trim();
  return `${+(v / 1e-15).toPrecision(digits)} f${unit}`;
}

// E-serisi standart değerler
const E24 = [1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];
const E96 = [1.00, 1.02, 1.05, 1.07, 1.10, 1.13, 1.15, 1.18, 1.21, 1.24, 1.27, 1.30, 1.33, 1.37, 1.40, 1.43, 1.47, 1.50, 1.54, 1.58, 1.62, 1.65, 1.69, 1.74, 1.78, 1.82, 1.87, 1.91, 1.96, 2.00, 2.05, 2.10, 2.15, 2.21, 2.26, 2.32, 2.37, 2.43, 2.49, 2.55, 2.61, 2.67, 2.74, 2.80, 2.87, 2.94, 3.01, 3.09, 3.16, 3.24, 3.32, 3.40, 3.48, 3.57, 3.65, 3.74, 3.83, 3.92, 4.02, 4.12, 4.22, 4.32, 4.42, 4.53, 4.64, 4.75, 4.87, 4.99, 5.11, 5.23, 5.36, 5.49, 5.62, 5.76, 5.90, 6.04, 6.19, 6.34, 6.49, 6.65, 6.81, 6.98, 7.15, 7.32, 7.50, 7.68, 7.87, 8.06, 8.25, 8.45, 8.66, 8.87, 9.09, 9.31, 9.53, 9.76];
export function nearestE(v, series = 'E96') {
  const S = series === 'E24' ? E24 : E96;
  const dec = Math.pow(10, Math.floor(Math.log10(v)));
  let best = null;
  for (const m of [dec / 10, dec, dec * 10]) for (const s of S) {
    const c = +(s * m).toPrecision(3);
    if (!best || Math.abs(Math.log(c / v)) < Math.abs(Math.log(best / v))) best = c;
  }
  return best;
}

/** Bisection ile f(x)=target çözümü (f monoton varsayılır) */
export function solve(f, target, lo, hi, iters = 80) {
  let flo = f(lo) - target;
  for (let i = 0; i < iters; i++) {
    const mid = 0.5 * (lo + hi);
    const fm = f(mid) - target;
    if ((fm > 0) === (flo > 0)) { lo = mid; flo = fm; } else hi = mid;
  }
  return 0.5 * (lo + hi);
}

// ------------------------------------------------- eliptik integral (AGM ile)
/** Birinci türden tam eliptik integral K(k), k = modül */
export function ellipK(k) {
  if (k >= 1) return Infinity;
  let a = 1, b = Math.sqrt(1 - k * k);
  for (let i = 0; i < 40 && Math.abs(a - b) > 1e-15; i++) { const an = (a + b) / 2; b = Math.sqrt(a * b); a = an; }
  return Math.PI / (2 * a);
}
/** K(k)/K(k') oranı */
export const kRatio = (k) => ellipK(k) / ellipK(Math.sqrt(1 - k * k));

// ============================================================================
// 1) İLETİM HATTI EMPEDANSI
// ============================================================================

/**
 * Microstrip — Hammerstad & Jensen (1980), kalınlık düzeltmeli.
 * w,h,t: mm   er: bağıl dielektrik sabiti
 * Doğruluk: 0.01 ≤ w/h ≤ 100 için ~%0.2 (statik). Döndürür {z0, eeff}
 */
export function microstrip({ w, h, t = 0.035, er = 4.5 }) {
  const u = w / h, T = t / h;
  const Z01 = (x) => {
    const f = 6 + (2 * Math.PI - 6) * Math.exp(-Math.pow(30.666 / x, 0.7528));
    return (ETA0 / (2 * Math.PI)) * Math.log(f / x + Math.sqrt(1 + (2 / x) ** 2));
  };
  const eeffU = (x) => {
    const a = 1 + Math.log((x ** 4 + (x / 52) ** 2) / (x ** 4 + 0.432)) / 49 + Math.log(1 + (x / 18.1) ** 3) / 18.7;
    const b = 0.564 * Math.pow((er - 0.9) / (er + 3), 0.053);
    return (er + 1) / 2 + ((er - 1) / 2) * Math.pow(1 + 10 / x, -a * b);
  };
  let u1 = u, ur = u;
  if (T > 0) {
    const coth = (x) => 1 / Math.tanh(x);
    const du1 = (T / Math.PI) * Math.log(1 + (4 * Math.E) / (T * coth(Math.sqrt(6.517 * u)) ** 2));
    const dur = 0.5 * (1 + 1 / Math.cosh(Math.sqrt(er - 1))) * du1;
    u1 = u + du1; ur = u + dur;
  }
  const z0 = Z01(ur) / Math.sqrt(eeffU(ur));
  const eeff = eeffU(ur) * (Z01(u1) / Z01(ur)) ** 2;
  return { z0, eeff };
}

/**
 * Topraklı eş düzlemli dalga kılavuzu (GCPW / conductor-backed CPW)
 * Ghione & Naldi / Wadell 3.4.x. w: iz genişliği, s: boşluk (gap), h: dielektrik
 * Kalınlık için Gupta düzeltmesi: Δ = 1.25t/π · (1 + ln(4πw/t))
 */
export function gcpw({ w, s, h, t = 0.035, er = 4.5 }) {
  // Qucs / KiCad PCB Calculator (coplanar.cpp) ile birebir aynı yöntem
  const k1 = w / (w + 2 * s);
  const q1 = kRatio(k1);
  const k3 = Math.tanh(Math.PI * w / (4 * h)) / Math.tanh(Math.PI * (w + 2 * s) / (4 * h));
  const q3 = kRatio(k3);
  let qz = 1 / (q1 + q3);
  let eeff = 1 + q3 * qz * (er - 1);
  if (t > 0) {
    const d = (t * 1.25 / Math.PI) * (1 + Math.log(4 * Math.PI * w / t));
    const se = s - d, we = w + d;
    const ke = we / (we + 2 * se);
    const qe = kRatio(ke);
    qz = 1 / (qe + q3);
    eeff = 1 + q3 * qz * (er - 1);
    eeff = eeff - (0.7 * (eeff - 1) * t / s) / (q1 + 0.7 * t / s);
  }
  const z0 = (ETA0 / 2) * qz / Math.sqrt(eeff);
  return { z0, eeff };
}

/** İstenen empedans için iz genişliği (mm) */
export function widthForZ0(type, z0, p) {
  const f = type === 'gcpw' ? (w) => gcpw({ ...p, w }).z0 : (w) => microstrip({ ...p, w }).z0;
  return solve(f, z0, 0.02, 12);   // Z0 w ile monoton azalır
}

/** Yayılım gecikmesi ps/mm */
export const tpdPsPerMm = (eeff) => Math.sqrt(eeff) / C0 * 1e-3 * 1e12;
/** Dalga boyu (mm) */
export const lambdaMm = (f, eeff) => C0 / (f * Math.sqrt(eeff)) * 1e3;

/** Dielektrik kaybı dB/mm (quasi-TEM) */
export function dielectricLossDbPerMm({ f, er, eeff, tand = 0.02 }) {
  const lam0 = C0 / f * 1e3; // mm
  return 27.3 * (er / Math.sqrt(eeff)) * ((eeff - 1) / (er - 1)) * tand / lam0;
}
/** İletken kaybı dB/mm (yaklaşık, deri etkisi, akım iz genişliğine yayılı) */
export function conductorLossDbPerMm({ f, w, z0 }) {
  const Rs = Math.sqrt(Math.PI * f * 4e-7 * Math.PI * RHO_CU); // Ω/kare
  return 8.686 * Rs / (z0 * (w * 1e-3)) * 1e-3;
}

// ============================================================================
// 2) IPC-2221 iz akım kapasitesi
// ============================================================================
// I = k · ΔT^0.44 · A^0.725  (A: mil², k=0.048 dış katman, 0.024 iç katman)
export const OZ_TO_UM = 34.79;
export function ipcCurrent({ w, tUm = 35, dT = 10, external = true }) {
  const k = external ? 0.048 : 0.024;
  const wMil = w / 0.0254, tMil = tUm / 25.4;
  return k * Math.pow(dT, 0.44) * Math.pow(wMil * tMil, 0.725);
}
export function ipcWidth({ I, tUm = 35, dT = 10, external = true }) {
  const k = external ? 0.048 : 0.024;
  const A = Math.pow(I / (k * Math.pow(dT, 0.44)), 1 / 0.725); // mil²
  return (A / (tUm / 25.4)) * 0.0254; // mm
}
/** İz DC direnci (Ω) — L,w mm; tUm µm */
export function traceR({ L, w, tUm = 35, temp = 25 }) {
  return RHO_CU * (1 + ALPHA_CU * (temp - 20)) * (L * 1e-3) / ((w * 1e-3) * (tUm * 1e-6));
}
/** Via DC direnci ve akım kapasitesi (kaplama 20 µm varsayılır) */
export function viaInfo({ drill, plating = 0.02, hBoard = 1.6 }) {
  const rO = drill / 2 + plating, rI = drill / 2;            // kaplanmış delik
  const A = Math.PI * (rO * rO - rI * rI);                    // mm²
  const R = RHO_CU * (hBoard * 1e-3) / (A * 1e-6);
  // IPC-2152'ye göre bir via yaklaşık çevre genişliğinde bir iz gibi davranır
  const circ = Math.PI * drill;
  const Imax = ipcCurrent({ w: circ, tUm: plating * 1000, dT: 10, external: false });
  // via endüktansı (Goldfarb/Howard Johnson): L = 0.2h[ln(4h/d)+1] nH, h,d mm
  const Lh = 0.2 * hBoard * (Math.log(4 * hBoard / drill) + 1);
  return { R, Imax, L_nH: Lh, area: A };
}

// ============================================================================
// 3) ZAYIFLATICI (π-pad) + parazitikli frekans analizi
// ============================================================================
export function piPad(z0, attDb) {
  const K = Math.pow(10, attDb / 20);
  return { K, Rshunt: z0 * (K + 1) / (K - 1), Rseries: z0 * (K * K - 1) / (2 * K) };
}

// Karmaşık sayı mini kütüphanesi
const cx = (re, im = 0) => ({ re, im });
const cadd = (a, b) => cx(a.re + b.re, a.im + b.im);
const csub = (a, b) => cx(a.re - b.re, a.im - b.im);
const cmul = (a, b) => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const cdiv = (a, b) => { const d = b.re * b.re + b.im * b.im; return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
const cabs = (a) => Math.hypot(a.re, a.im);
const cinv = (a) => cdiv(cx(1), a);
export const complex = { cx, cadd, csub, cmul, cdiv, cabs, cinv };

/** Gerçek bir SMD direncin empedansı: (R + jωL) || (1/jωC) */
function zResistor(R, f, L = 0.4e-9, Cp = 0.05e-12) {
  const w = 2 * Math.PI * f;
  const zs = cx(R, w * L);
  if (!Cp) return zs;
  const yc = cx(0, w * Cp);
  return cinv(cadd(cinv(zs), yc));
}
const abcdMul = (A, B) => [
  [cadd(cmul(A[0][0], B[0][0]), cmul(A[0][1], B[1][0])), cadd(cmul(A[0][0], B[0][1]), cmul(A[0][1], B[1][1]))],
  [cadd(cmul(A[1][0], B[0][0]), cmul(A[1][1], B[1][0])), cadd(cmul(A[1][0], B[0][1]), cmul(A[1][1], B[1][1]))]];
const abcdSeries = (z) => [[cx(1), z], [cx(0), cx(1)]];
const abcdShunt = (z) => [[cx(1), cx(0)], [cinv(z), cx(1)]];
function abcdLine(z0, f, lenMm, eeff, lossDbPerMm = 0) {
  const beta = 2 * Math.PI * f * Math.sqrt(eeff) / C0 * lenMm * 1e-3;
  const alpha = (lossDbPerMm * lenMm) / 8.686;
  // cosh(γl), sinh(γl) — γl = α + jβ
  const ch = cx(Math.cosh(alpha) * Math.cos(beta), Math.sinh(alpha) * Math.sin(beta));
  const sh = cx(Math.sinh(alpha) * Math.cos(beta), Math.cosh(alpha) * Math.sin(beta));
  return [[ch, cmul(cx(z0), sh)], [cdiv(sh, cx(z0)), ch]];
}

/**
 * Giriş zinciri: SMA → hat(l1) → π-pad → hat(l2) → [50Ω sonlandırma || Cin karşılaştırıcı]
 * Döndürür: {f, s11dB, gainDb (Vkarş/Vgiriş), atten}
 */
export function inputChainResponse({ f, Rsh1, Rser, Rsh2, Rterm, Cin = 1.0e-12, z0 = 50, eeff = 3.3, l1 = 8, l2 = 4, parasitics = true, tand = 0.02, er = 4.5 }) {
  const P = parasitics ? {} : { L: 0, C: 0 };
  const zr = (R) => parasitics ? zResistor(R, f) : cx(R);
  const loss = dielectricLossDbPerMm({ f, er, eeff, tand });
  let M = abcdLine(z0, f, l1, eeff, loss);
  M = abcdMul(M, abcdShunt(zr(Rsh1)));
  M = abcdMul(M, abcdSeries(zr(Rser)));
  M = abcdMul(M, abcdShunt(zr(Rsh2)));
  M = abcdMul(M, abcdLine(z0, f, l2, eeff, loss));
  // yük: sonlandırma direnci || Cin (+ via endüktansı ~0.3 nH sonlandırma toprağı)
  const w = 2 * Math.PI * f;
  let zTerm = parasitics ? cadd(zResistor(Rterm, f), cx(0, w * 0.35e-9)) : cx(Rterm);
  const zC = Cin > 0 ? cx(0, -1 / (w * Cin)) : null;
  const zL = zC ? cinv(cadd(cinv(zTerm), cinv(zC))) : zTerm;
  const [[A, B], [C, D]] = M;
  const zin = cdiv(cadd(cmul(A, zL), B), cadd(cmul(C, zL), D));
  const gam = cdiv(csub(zin, cx(z0)), cadd(zin, cx(z0)));
  // Vload / Vin(port) : Vin = A·VL + B·IL, IL = VL/zL
  const vinOverVl = cadd(A, cdiv(B, zL));
  const gain = cinv(vinOverVl);
  return { f, s11dB: db20(cabs(gam)), gainDb: db20(cabs(gain)), zin };
}

// ============================================================================
// 4) LVPECL Thevenin sonlandırma ve güç
// ============================================================================
export function thevenin(R1, R2, Vcc) {
  return { Rth: par(R1, R2), Vth: Vcc * R2 / (R1 + R2) };
}
/**
 * Bir LVPECL çıkış hattının (tek uç) güç analizi — Thevenin (R1: VCC'ye, R2: GND'ye)
 * voh/vol: çıkış seviyeleri. Döndürür: ortalama VCC akımı (direnç + sürücü) vb.
 */
export function pecLineCurrents({ R1 = 130, R2 = 82, Vcc = 3.3, voh = 2.32, vol = 1.6 }) {
  const st = (v) => {
    const iR1 = (Vcc - v) / R1, iR2 = v / R2, iDrv = iR2 - iR1;
    return { iR1, iR2, iDrv, pR1: iR1 * iR1 * R1, pR2: iR2 * iR2 * R2 };
  };
  const H = st(voh), L = st(vol);
  return { H, L, avgSupply: 0.5 * (H.iR1 + L.iR1 + H.iDrv + L.iDrv) };
}

// ============================================================================
// 5) DAC + ±2.048 V bipolar dönüştürücü
// ============================================================================
export function dacChain({ code, vref = 2.048, bits = 12, rf = 10e3, rg = 10e3 }) {
  const vdac = vref * code / (1 << bits);
  const vth = vdac * (1 + rf / rg) - vref * (rf / rg);
  return { vdac, vth };
}

// ============================================================================
// 6) Lineer regülatör termal analizi
// ============================================================================
export function linearReg({ vin, vout, iout, iq = 0.005, thetaJA, thetaJC, thetaCS = 0.5, thetaSA = null, ta = 25, tjMax = 125 }) {
  const P = (vin - vout) * iout + vin * iq;
  const theta = thetaSA != null ? thetaJC + thetaCS + thetaSA : thetaJA;
  const tj = ta + P * theta;
  return { P, theta, tj, margin: tjMax - tj, ok: tj <= tjMax - 15, headroom: vin - vout };
}

// ============================================================================
// 7) LM2596 ters çeviren (buck-boost) dönüştürücü
// ============================================================================
/**
 * vin: giriş (V), vout: |çıkış| (V, pozitif değer), iout: A, L: H, fsw: Hz,
 * vsat: anahtar düşümü, vd: diyot düşümü, cout: F, esr: Ω
 */
export function invBuckBoost({ vin, vout, iout, L = 33e-6, fsw = 150e3, vsat = 1.0, vd = 0.5, cout = 470e-6, esr = 0.06, ilim = 3.0 }) {
  const D = (vout + vd) / (vin - vsat + vout + vd);           // CCM görev oranı
  const ilAvgCcm = iout / (1 - D);
  const dI = (vin - vsat) * D / (fsw * L);                     // tepe-tepe dalgalanma
  const ccm = ilAvgCcm > dI / 2;
  let ipk, Dop = D, mode;
  if (ccm) { ipk = ilAvgCcm + dI / 2; mode = 'CCM'; }
  else {
    // DCM: enerji dengesinden tepe akım: ½·L·Ipk²·fsw = Pout_inductor
    const P = iout * (vout + vd);
    ipk = Math.sqrt(2 * P / (L * fsw));
    Dop = ipk * L * fsw / (vin - vsat);
    mode = 'DCM';
  }
  // çıkış dalgalanması: anahtar iletimde çıkış kondansatörü tüm yük akımını verir + ESR·Ipk
  const rippleC = iout * Dop / (fsw * cout);
  const rippleEsr = ipk * esr;
  const ripple = rippleC + rippleEsr;
  const ioutMax = (ilim * 0.9 - dI / 2) * (1 - D);
  const vStress = vin + vout;                                    // IC VIN-GND(=−VOUT) arası
  const iin = (iout * vout) / (vin * 0.75);
  return { D, Dop, mode, ilAvgCcm, dI, ipk, ripple, rippleC, rippleEsr, ioutMax, vStress, iin };
}
/** LM2596-ADJ geri besleme: Vout = Vref (1 + R2/R1) */
export const lm2596Adj = ({ r1, r2, vref = 1.23 }) => vref * (1 + r2 / r1);

/** İkinci derece LC filtresi (ESR sönümlü) */
export function lcFilter({ L, C, esr = 0.1, rL = 0.05, rload = 160, f, cHf = 0, esrHf = 0.005 }) {
  const Ct = C + cHf;
  const f0 = 1 / (2 * Math.PI * Math.sqrt(L * Ct));
  const Z0 = Math.sqrt(L / Ct);
  const Q = 1 / ((esr + rL) / Z0 + Z0 / rload);
  const w = 2 * Math.PI * f;
  // H = Zc||R / (ZL + Zc||R) — elektrolitik (ESR) ∥ seramik (ESRhf)
  const zL = cx(rL, w * L);
  let yC = cinv(cx(esr, -1 / (w * C)));
  if (cHf > 0) yC = cadd(yC, cinv(cx(esrHf, -1 / (w * cHf))));
  const zP = cinv(cadd(yC, cx(1 / rload)));
  const H = cdiv(zP, cadd(zL, zP));
  return { f0, Q, Z0, attDb: db20(cabs(H)) };
}

// ============================================================================
// 8) Zamanlama & jitter & ETS
// ============================================================================
/** Saat jitter'ı kaynaklı SNR (dB) — sinüs, frekans f, rms jitter σ */
export const jitterSnr = (f, sigma) => -20 * Math.log10(2 * Math.PI * f * sigma);
/** Kök-kareler toplamı */
export const rss = (...x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0));

/**
 * Vernier (frekans ofsetli) ETS:
 * fsig = N·fs + Δf  → her örnek Δt_eq = Δf/(fs·fsig) kadar eşdeğer zamanda ilerler.
 */
export function etsVernier({ fsig, fs }) {
  const r = fsig / fs;
  const N = Math.round(r);
  const eps = r - N;                     // örnek başına periyot kesri (−0.5..0.5)
  const df = eps * fs;                   // frekans ofseti
  const dtEq = Math.abs(eps) / fsig;     // eşdeğer zaman adımı
  const ptsPerPeriod = eps !== 0 ? 1 / Math.abs(eps) : Infinity;
  return { r, N, eps, df, dtEq, fsEq: dtEq > 0 ? 1 / dtEq : Infinity, ptsPerPeriod };
}

/** Bant genişliği ↔ yükselme süresi */
export const bwFromTr = (tr) => 0.35 / tr;
/** Gauss tipi kaskad yükselme süresi */
export const trCascade = (...t) => rss(...t);
