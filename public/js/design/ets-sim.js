// ============================================================================
// ETS-2G — Eşdeğer zamanlı örnekleme simülatörü (firmware algoritmasının birebir modeli)
// Zincir: sinyal (50 Ω) → ÷3 zayıflatıcı → karşılaştırıcı BW (Gauss) + gürültü + ofset
//         → LE kenarında karar (jitter'lı) → DFF → MCU; MCU eşiği MCP4921 + OPA197 ile ayarlar.
// ============================================================================

// ---------------------------------------------------------------- rastgele
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  const u = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return (s >>> 0) / 4294967296; };
  const gauss = () => { let a = 0, b = 0; while (a === 0) a = u(); b = u(); return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b); };
  return { u, gauss };
}

// ---------------------------------------------------------------- FFT (radix-2)
function fft(re, im, inv = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = 2 * Math.PI / len * (inv ? 1 : -1);
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

// ---------------------------------------------------------------- dalga biçimleri (bir periyot, faz 0..1)
export const WAVES = {
  sine: { name: 'Sinüs', f: (p) => Math.sin(2 * Math.PI * p) },
  square: { name: 'Kare (saat)', f: (p, o) => trap(p, o.duty, o.trFrac) },
  pulse: { name: 'Darbe (%10)', f: (p, o) => trap(p, 0.1, o.trFrac) },
  step: { name: 'Basamak / TDR', f: (p, o) => tdr(p, o) },
  tri: { name: 'Üçgen', f: (p) => (p < 0.5 ? -1 + 4 * p : 3 - 4 * p) },
  am: { name: 'AM (%50, 1/8 taşıyıcı)', f: (p) => (1 + 0.5 * Math.sin(2 * Math.PI * p)) * Math.sin(2 * Math.PI * 8 * p) / 1.5 },
};
function trap(p, duty, tr) {
  // ±1 kare dalga, kenarlar doğrusal (tr = 10–90 % süre / periyot)
  const r = Math.max(tr / 0.8, 1e-6);
  const e1 = r / 2, e2 = duty - r / 2, e3 = duty + r / 2, e4 = 1 - r / 2;
  if (p < e1) return -1 + 2 * (p + r / 2) / r;
  if (p < e2) return 1;
  if (p < e3) return 1 - 2 * (p - e2) / r;
  if (p < e4) return -1;
  return -1 + 2 * (p - e4) / r;
}
function tdr(p, o) {
  // TDR benzeri: 0'dan basamak, %20'de yansıma (+0.3), periyot sonunda geri dönüş
  const r = Math.max(o.trFrac / 0.8, 1e-6);
  const s = (x) => Math.min(1, Math.max(0, x / r + 0.5));
  return -1 + 1.4 * s(p - 0.1) + 0.6 * s(p - 0.32) - 2 * s(p - 0.8);
}

/**
 * Bir periyotluk bant sınırlı dalga tablosu üretir.
 * @returns {Float64Array} ideal, filtered (N nokta)
 */
export function buildTable({ wave = 'sine', fsig, amp, offset = 0, duty = 0.5, tr = 100e-12, bw = 2.5e9, N = 4096 }) {
  const o = { duty, trFrac: tr * fsig };
  const re = new Float64Array(N), im = new Float64Array(N), ideal = new Float64Array(N);
  for (let i = 0; i < N; i++) { ideal[i] = offset + amp * WAVES[wave].f(i / N, o); re[i] = ideal[i]; }
  fft(re, im);
  const a = Math.log(2) / (2 * bw * bw);        // |H(fc)| = 1/√2 Gauss
  for (let k = 0; k < N; k++) {
    const h = k <= N / 2 ? k : N - k;
    const f = h * fsig;
    const g = Math.exp(-a * f * f);
    re[k] *= g; im[k] *= g;
  }
  fft(re, im, true);
  return { ideal, filt: re, N };
}
const lerpTable = (tab, phase) => {
  const N = tab.length, x = (((phase % 1) + 1) % 1) * N;
  const i = Math.floor(x), f = x - i;
  return tab[i % N] * (1 - f) + tab[(i + 1) % N] * f;
};

/**
 * Tam edinim simülasyonu.
 * o: { wave, fsig, amp, offset, duty, tr, bw, fs, eps (örnek başına periyot kesri; null → fsig/fs'den),
 *      jitter (s rms), noise (V rms karşılaştırıcı girişinde), vos (V), inl (LSB), att (÷ oranı),
 *      algo: 'sar'|'sweep', bins, window (s), sweepLevels, seed, settleTau (s) }
 */
export function simulate(o) {
  const R = rng(o.seed || 7);
  const T = 1 / o.fsig;
  const tab = buildTable(o);
  const bins = o.bins || 128;
  const win = o.window || T;                 // görüntü penceresi (eşdeğer zaman)
  const att = o.att || 3;
  const vref = 2.048;
  const codeToVth = (c) => 2 * (vref * c / 4096) - vref + (o.inl || 0) * 1e-3 * Math.sin(Math.PI * c / 4096) * 2;
  // vernier: her örnek, sinyalin fazında Δφ = frac(fsig/fs) ilerler
  // ppp (periyot başına nokta) verilirse DUT frekansı fsig = N·fs + fs/ppp olacak şekilde ε seçilir
  let eps = o.eps;
  if (eps == null && o.ppp) eps = 1 / o.ppp;
  const ratio = o.fsig / o.fs;
  const dphi = eps != null ? eps : ratio - Math.round(ratio);
  const phaseAt = (k) => ((k * dphi) % 1 + 1) % 1;
  // pencere başlangıcı (ön-tetik): pencere genişliğinin kesri
  const t0 = (o.offsetPhase || 0) * win;
  // her bin'in eşdeğer zaman merkezi → faz
  const binPhase = (b) => ((((t0 + (b + 0.5) / bins * win) / T) % 1) + 1) % 1;
  // örnek fazından bin'e: pencere içindeki tüm kopyalar
  const mA = Math.floor(t0 / T) - 1, mB = Math.ceil((t0 + win) / T) + 1;
  const binsOfPhase = (ph) => {
    const out = [];
    for (let m = mA; m <= mB; m++) {
      const teq = (ph + m) * T - t0;
      if (teq >= 0 && teq < win) out.push(Math.floor(teq / win * bins));
    }
    return out;
  };
  // eşik oturma hatası (önceki koddan): tau varsa
  const tSample = 1 / o.fs;
  const settleErr = o.settleTau ? Math.exp(-tSample / o.settleTau) : 0;
  let lastVth = 0;
  const decide = (k, vth) => {
    const tj = R.gauss() * (o.jitter || 0);
    const ph = phaseAt(k) + tj * o.fsig;
    const vin = lerpTable(tab.filt, ph) / att + R.gauss() * (o.noise || 0);
    const vEff = vth + (lastVth - vth) * settleErr;
    lastVth = vEff;
    return vin > vEff + (o.vos || 0) ? 1 : 0;
  };
  const value = new Float64Array(bins).fill(NaN);
  let samples = 0;
  // Edinim ızgarası: pencere bir periyottan uzunsa periyot başına P faz bin'i kullanılır (aynı faz = aynı gerilim),
  // görüntü bin'leri fazdan türetilir. Pencere ≤ periyot ise doğrudan pencere bin'leri.
  const usePhase = win > T * 1.0001;
  const P = usePhase ? Math.max(16, Math.round(bins * T / win)) : bins;
  const acqOf = (ph) => {
    if (usePhase) return [Math.min(P - 1, Math.floor(ph * P))];
    return binsOfPhase(ph);
  };
  const toDisplay = (acq) => {
    if (!usePhase) { for (let b = 0; b < bins; b++) value[b] = acq[b]; return; }
    for (let b = 0; b < bins; b++) value[b] = acq[Math.min(P - 1, Math.floor(binPhase(b) * P))];
  };
  if (o.algo === 'sweep') {
    // Eşik taraması + sayım: L seviye; her seviyede yeterli örnek → her bin için 1'lerin oranı toplanır
    const L = o.sweepLevels || 256;
    const vMin = -vref, vMax = vref;
    const ones = new Float64Array(P), cnt = new Float64Array(P);
    const perLevel = Math.ceil(Math.max(P, 1 / Math.max(Math.abs(dphi), 1e-9)) * 1.2);
    let k = 0;
    for (let l = 0; l < L; l++) {
      const code = Math.round((l + 0.5) / L * 4096 - 0.5);
      const vth = codeToVth(code);
      const accO = new Float64Array(P), accN = new Float64Array(P);
      for (let s = 0; s < perLevel; s++, k++) {
        const bit = decide(k, vth);
        for (const b of acqOf(phaseAt(k))) { accO[b] += bit; accN[b]++; }
      }
      for (let b = 0; b < P; b++) if (accN[b]) { ones[b] += accO[b] / accN[b]; cnt[b]++; }
    }
    samples = k;
    const acq = new Float64Array(P);
    for (let b = 0; b < P; b++) acq[b] = cnt[b] ? (vMin + (vMax - vMin) * ones[b] / cnt[b]) * att : NaN;
    toDisplay(acq);
  } else {
    // SAR: her bin için 12 adımlık ikili arama. MCU, bir sonraki örneğin düşeceği bin'i bilir (deterministik faz).
    const lo = new Int32Array(P).fill(0), hi = new Int32Array(P).fill(4096), step = new Int32Array(P);
    const avg = Math.max(1, o.avg || 1);
    const acc = new Float64Array(P), nacc = new Float64Array(P);
    let k = 0, done = 0;
    const reach = usePhase ? P : Math.max(1, Math.round(P * Math.min(1, win / T)));   // pencerede erişilebilir bin sayısı
    const maxSamples = Math.min(4e6, Math.ceil(13 * avg * Math.max(P, 1 / Math.max(Math.abs(dphi), 1e-9)) * 4 + 1e5));
    for (let pass = 0; pass < avg; pass++) {
      lo.fill(0); hi.fill(4096); step.fill(0); done = 0;
      while (done < reach && k < maxSamples) {
        const bl = acqOf(phaseAt(k));
        if (!bl.length) { k++; continue; }
        const b = bl[0];
        if (step[b] >= 12) { k++; continue; }
        const mid = (lo[b] + hi[b]) >> 1;
        const bit = decide(k, codeToVth(mid));
        if (bit) lo[b] = mid; else hi[b] = mid;
        step[b]++;
        if (step[b] === 12) { done++; acc[b] += codeToVth((lo[b] + hi[b]) / 2) * att; nacc[b]++; }
        k++;
      }
    }
    samples = k;
    const out = new Float64Array(P);
    for (let b = 0; b < P; b++) out[b] = nacc[b] ? acc[b] / nacc[b] : NaN;
    toDisplay(out);
  }
  // referanslar: bin merkezlerinde gerçek (filtreli) ve ideal sinyal
  const truthF = new Float64Array(bins), truthI = new Float64Array(bins);
  for (let b = 0; b < bins; b++) { const ph = binPhase(b); truthF[b] = lerpTable(tab.filt, ph); truthI[b] = lerpTable(tab.ideal, ph); }
  // hata
  let se = 0, n = 0;
  for (let b = 0; b < bins; b++) if (!isNaN(value[b])) { se += (value[b] - truthF[b]) ** 2; n++; }
  const rmsErr = Math.sqrt(se / Math.max(n, 1));
  const fullScale = 2 * vref * att;
  const enob = Math.log2(fullScale / (rmsErr * Math.sqrt(12) + 1e-12));
  // ölçümler
  const vals = [...value].filter((v) => !isNaN(v));
  const vmax = Math.max(...vals), vmin = Math.min(...vals);
  const mean = vals.reduce((s, v) => s + v, 0) / vals.length;
  const rms = Math.sqrt(vals.reduce((s, v) => s + (v - mean) ** 2, 0) / vals.length);
  // yükselme süresi (ilk yükselen kenar, %10–90)
  let tr1090 = null;
  {
    const lo10 = vmin + 0.1 * (vmax - vmin), hi90 = vmin + 0.9 * (vmax - vmin);
    let t10 = null;
    const cross = (b, lvl) => (b - 1 + (lvl - value[b - 1]) / (value[b] - value[b - 1]));
    for (let b = 1; b < bins; b++) {
      if (isNaN(value[b]) || isNaN(value[b - 1])) continue;
      if (t10 == null && value[b - 1] < lo10 && value[b] >= lo10) t10 = cross(b, lo10);
      if (t10 != null && value[b - 1] < hi90 && value[b] >= hi90) { tr1090 = (cross(b, hi90) - t10) * win / bins; break; }
    }
  }
  return {
    value, truthF, truthI, bins, win, samples,
    fDut: Math.round(ratio) * o.fs + dphi * o.fs, df: dphi * o.fs,
    tAcq: samples / o.fs, dtEq: Math.abs(dphi) * T, eqRate: Math.abs(dphi) > 0 ? o.fsig / Math.abs(dphi) : Infinity, ptsPerPeriod: Math.abs(dphi) > 0 ? 1 / Math.abs(dphi) : Infinity,
    rmsErr, enob, vmax, vmin, vpp: vmax - vmin, mean, rms, tr1090, dphi,
  };
}


/**
 * SIRALI ETS (kullanıcı mimarisi): sinyal tetik/saat ile faz kilitli. Her nokta bir SY100EP195V gecikme kodu:
 * örnek anı t = d(kod) + jitter (LE yükselen kenarı). PIC her kodda eşiği 12 adımlık SAR (veya seviye taraması) ile bulur.
 * o: { wave, fsig, amp, offset, duty, tr, bw, phase (tetik→sinyal faz kayması, periyot kesri), fClk, jitter, noise, vos,
 *      inl, att, algo, avg, sweepLevels, bins, codeMin, lut (kod→zaman kalibrasyonu), dOf(code) → ns (gerçek), seed }
 */
export function simulateSeq(o) {
  const R = rng(o.seed || 7);
  const tab = buildTable(o);
  const att = o.att || 3, vref = 2.048;
  const bins = o.bins || 256;
  const codeToVth = (c) => 2 * (vref * c / 4096) - vref + (o.inl || 0) * 1e-3 * Math.sin(Math.PI * c / 4096) * 2;
  const c0 = Math.max(0, o.codeMin || 0), c1 = 1023;
  const codes = Array.from({ length: bins }, (_, i) => Math.round(c0 + (c1 - c0) * i / (bins - 1)));
  const tTrue = codes.map((c) => o.dOf(c));                                   // ns, gerçek gecikme
  const lsb = (o.dOf(1023) - o.dOf(0)) / 1023;
  const tNom = codes.map((c) => o.dOf(0) + c * lsb);                          // kalibrasyonsuz varsayım (doğrusal)
  const tShow = o.lut ? tTrue : tNom;
  const sig = (tns) => lerpTable(tab.filt, (o.phase || 0) + tns * 1e-9 * o.fsig);
  const decide = (i, vth) => {
    const tj = R.gauss() * (o.jitter || 0) * 1e9;
    const vin = sig(tTrue[i] + tj) / att + R.gauss() * (o.noise || 0);
    return vin > vth + (o.vos || 0) ? 1 : 0;
  };
  const value = new Float64Array(bins).fill(NaN);
  let decisions = 0, dacWrites = 0;
  if (o.algo === 'sweep') {
    const L = o.sweepLevels || 128, M = 16;                                    // seviye başına kod başına M saat
    const ones = new Float64Array(bins);
    for (let l = 0; l < L; l++) {
      const vth = codeToVth(Math.round((l + 0.5) / L * 4096 - 0.5)); dacWrites++;
      for (let i = 0; i < bins; i++) { let k = 0; for (let m = 0; m < M; m++) k += decide(i, vth); ones[i] += k / M; decisions += M; }
    }
    for (let i = 0; i < bins; i++) value[i] = (-vref + 2 * vref * ones[i] / L) * att;
  } else {
    const avg = Math.max(1, o.avg || 1);
    for (let i = 0; i < bins; i++) {
      let acc = 0;
      for (let p = 0; p < avg; p++) {
        let lo = 0, hi = 4096;
        for (let s = 0; s < 12; s++) { const mid = (lo + hi) >> 1; dacWrites++; decisions++; if (decide(i, codeToVth(mid))) lo = mid; else hi = mid; }
        acc += codeToVth((lo + hi) / 2) * att;
      }
      value[i] = acc / avg;
    }
  }
  // gösterim: noktalar tShow'a göre sıralı (LUT'suz durumda kod sırası = varsayılan zaman sırası)
  const idx = [...codes.keys()].sort((a, b) => tShow[a] - tShow[b]);
  const pts = idx.map((i) => ({ t: tShow[i], v: value[i], code: codes[i], tTrue: tTrue[i] }));
  const tFrom = pts[0].t, tTo = pts[pts.length - 1].t;
  // tek düze ızgaraya yeniden örnekleme (OLED + ölçümler): gösterilen zaman ekseninde
  const U = 256, uni = new Float64Array(U), truthF = new Float64Array(U), truthI = new Float64Array(U);
  let j = 0;
  for (let u = 0; u < U; u++) {
    const t = tFrom + (tTo - tFrom) * u / (U - 1);
    while (j < pts.length - 2 && pts[j + 1].t < t) j++;
    const a = pts[j], b = pts[j + 1], f = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
    uni[u] = a.v + (b.v - a.v) * Math.max(0, Math.min(1, f));
    truthF[u] = sig(t); truthI[u] = lerpTable(tab.ideal, (o.phase || 0) + t * 1e-9 * o.fsig);
  }
  let se = 0; for (let u = 0; u < U; u++) se += (uni[u] - truthF[u]) ** 2;
  const rmsErr = Math.sqrt(se / U);
  const enob = Math.log2(2 * vref * att / (rmsErr * Math.sqrt(12) + 1e-12));
  let vmax = -1e9, vmin = 1e9; for (const v of value) { vmax = Math.max(vmax, v); vmin = Math.min(vmin, v); }
  let tr1090 = null;
  { const l10 = vmin + 0.1 * (vmax - vmin), h90 = vmin + 0.9 * (vmax - vmin); let t10 = null;
    for (let u = 1; u < U; u++) {
      const x = (lvl) => (u - 1 + (lvl - uni[u - 1]) / (uni[u] - uni[u - 1])) * (tTo - tFrom) / (U - 1);
      if (t10 == null && uni[u - 1] < l10 && uni[u] >= l10) t10 = x(l10);
      if (t10 != null && uni[u - 1] < h90 && uni[u] >= h90) { tr1090 = (x(h90) - t10) * 1e-9; break; }
    } }
  // edinim süresi tahmini: her karar 1 saat periyodu + DAC yazımı (SPI 16 bit @ 8 MHz ≈ 2 µs) + eşik oturması (küçük adım ≈ 3 µs)
  const tDac = 2e-6 + 3e-6, tCode = 1e-6;
  const tAcq = decisions / o.fClk + dacWrites * tDac + bins * tCode;
  // en büyük geri adım (LUT'suz zaman ekseninde)
  let back = 0; for (let i = 1; i < bins; i++) back = Math.min(back, tTrue[i] - tTrue[i - 1]);
  return { pts, value: uni, truthF, truthI, bins: U, tFrom, tTo, vmax, vmin, vpp: vmax - vmin, rmsErr, enob, tr1090, decisions, tAcq, lsb, back, nPts: bins };
}


// 5×7 piksel font (firmware ile aynı) — satırlar üstten alta, 5 bit
const F57 = {
  '0': '01110 10001 10011 10101 11001 10001 01110', '1': '00100 01100 00100 00100 00100 00100 01110', '2': '01110 10001 00001 00010 00100 01000 11111',
  '3': '11111 00010 00100 00010 00001 10001 01110', '4': '00010 00110 01010 10010 11111 00010 00010', '5': '11111 10000 11110 00001 00001 10001 01110',
  '6': '00110 01000 10000 11110 10001 10001 01110', '7': '11111 00001 00010 00100 01000 01000 01000', '8': '01110 10001 10001 01110 10001 10001 01110',
  '9': '01110 10001 10001 01111 00001 00010 01100', A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110', D: '11100 10010 10001 10001 10001 10010 11100', E: '11111 10000 10000 11110 10000 10000 11111',
  F: '11111 10000 10000 11110 10000 10000 10000', G: '01110 10001 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '01110 00100 00100 00100 00100 00100 01110', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 10001 11001 10101 10011 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000', R: '11110 10001 10001 11110 10100 10010 10001', S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 10101 01010', X: '10001 10001 01010 00100 01010 10001 10001', Y: '10001 10001 01010 00100 00100 00100 00100',
  Z: '11111 00001 00010 00100 01000 10000 11111', m: '00000 00000 11010 10101 10101 10001 10001', n: '00000 00000 10110 11001 10001 10001 10001',
  p: '00000 00000 11110 10001 11110 10000 10000', u: '00000 00000 10001 10001 10001 10011 01101', s: '00000 00000 01110 10000 01110 00001 11110',
  f: '00110 01001 01000 11100 01000 01000 01000', k: '10000 10000 10010 10100 11000 10100 10010', d: '00001 00001 01101 10011 10001 10011 01101',
  v: '00000 00000 10001 10001 10001 01010 00100', '/': '00000 00001 00010 00100 01000 10000 00000', '.': '00000 00000 00000 00000 00000 01100 01100',
  '-': '00000 00000 00000 11111 00000 00000 00000', ':': '00000 01100 01100 00000 01100 01100 00000', ' ': '00000 00000 00000 00000 00000 00000 00000',
};
export function oledText(buf, x, y, str, inv = false) {
  for (const ch of String(str)) {
    const g = F57[ch] || F57[ch.toUpperCase()] || F57[' '];
    const rows = g.split(' ');
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
      const on = rows[r][c] === '1';
      const xx = x + c, yy = y + r;
      if (xx >= 0 && xx < 128 && yy >= 0 && yy < 64) buf[yy * 128 + xx] = inv ? (on ? 0 : 1) : (on ? 1 : buf[yy * 128 + xx]);
    }
    x += 6;
  }
  return x;
}

// ---------------------------------------------------------------- 1-bit OLED çizimi (SSD1306 128×64)
export function renderOled(buf, res, o) {
  // buf: Uint8Array(128*64), 1 = piksel yanık
  buf.fill(0);
  const set = (x, y) => { if (x >= 0 && x < 128 && y >= 0 && y < 64) buf[y * 128 + x] = 1; };
  // ızgara: dalga alanı y 9..56 (48 px, 6 bölme × 8 px), x 0..127 (8 bölme × 16 px)
  const Y0 = 9, H = 48;
  for (let x = 0; x < 128; x += 2) { set(x, Y0); set(x, Y0 + H - 1); }
  for (let d = 1; d < 6; d++) for (let x = 0; x < 128; x += 4) set(x, Y0 + d * 8);
  for (let d = 1; d < 8; d++) for (let y = Y0; y < Y0 + H; y += 3) set(d * 16, y);
  // dalga
  const vdiv = o.vdiv, mid = Y0 + H / 2;
  let prev = null;
  for (let x = 0; x < 128; x++) {
    const b = Math.floor(x / 128 * res.bins);
    const v = res.value[b];
    if (isNaN(v)) { prev = null; continue; }
    const y = Math.round(mid - (v - (o.vofs || 0)) / vdiv * 8);
    const yc = Math.max(Y0, Math.min(Y0 + H - 1, y));
    if (prev != null) { const a = Math.min(prev, yc), c = Math.max(prev, yc); for (let yy = a; yy <= c; yy++) set(x, yy); }
    else set(x, yc);
    prev = yc;
  }
  // tetik/sıfır işareti
  for (let i = 0; i < 3; i++) { set(i, mid - i); set(i, mid + i); }
}
