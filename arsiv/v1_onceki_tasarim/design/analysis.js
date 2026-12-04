// ============================================================================
// ETS-2G — Devre analizi: güç bütçesi, termal, zamanlama, arayüz seviyeleri
// Tüm sayılar datasheet değerlerinden (kaynaklar yorumlarda) türetilir.
// ============================================================================
import * as K from './calc.js';

// ------------------------------------------------------------ çalışma noktası
export const DEFAULTS = {
  vinAdapter: 9.0,        // V
  diodeVf: 0.35,          // SS34 @0.5 A (Vishay grafik)
  ta: 25,                 // ortam °C
  hsTheta7805: 12,        // °C/W soğutucu (θsa)
  hsTheta7905: 25,        // °C/W küçük soğutucu
  ldoCopperTheta: 66,     // °C/W SOT-223, 1 in² bakır (TI LM1117 Tablo 9-2)
  fStrobe: 100e3,         // Hz
  strobeDuty: 0.5,
  boardH: 1.6, er: 4.5, cuUm: 35, gap: 0.20,
};

// ------------------------------------------------------------ seviye verileri
// (min, typ, max) — kaynak: ilgili datasheet tabloları @ VCC = 3.3 V
export const LEVELS = {
  EP14_OUT: { voh: [2.155, 2.280, 2.405], vol: [1.305, 1.530, 1.700], src: 'MC100LVEP14 DC tablosu, 50 Ω → VCC−2 V' },
  EPT20_OUT: { voh: [2.155, 2.280, 2.405], vol: [1.355, 1.480, 1.605], src: 'MC100EPT20 DC tablosu' },
  LMH_OUT: { voh: [2.10, 2.20, 2.30], vol: [1.70, 1.80, 1.90], src: 'LMH7322: VOH = VCCO−1.1 V, VOL = VCCO−1.5 V (tipik; ±0.1 V varsayıldı)' },
  EPT21_IN: { cmr: [1.2, 3.3], vppMin: 0.150, src: 'MC100EPT21: VIHCMR 1.2–3.3 V, VPP ≥ 150 mV' },
  EP14_IN: { cmr: [1.2, 3.3], vppMin: 0.150, src: 'MC100LVEP14: VIHCMR 1.2–3.3 V, VPP ≥ 150 mV' },
  LMH_LE: { vri: [-3.6, 2.5], vdMin: 0.100, src: 'LMH7322: VRI-LE = VEE+1.4 … VCCO−0.8 V; min fark 100 mV; PECL sürüş VCCO−VEE ≥ 3.3 V ise izinli' },
  EPT21_TTL: { voh: 2.4, vol: 0.5, src: 'MC100EPT21: VOH ≥ 2.4 V @ −3 mA, VOL ≤ 0.5 V @ 24 mA' },
  LVC_IN: { vih: 2.0, vil: 0.8, src: 'SN74LVC1G: VIH ≥ 2.0 V, VIL ≤ 0.8 V (VCC 2.7–3.6 V)' },
  LVC_OUT: { voh: 3.1, vol: 0.2, src: 'SN74LVC1G: VOH ≥ VCC−0.2 V, VOL ≤ 0.2 V @ |IO| ≤ 100 µA' },
  LVC14_IN: { vtp: [1.48, 1.92], vtn: [0.89, 1.20], src: 'SN74LVC1G17/14 Schmitt eşikleri @ VCC = 3.0 V' },
  PIC_OUT: { voh: 2.6, vol: 0.6, src: 'PIC18F25K22: VOH ≥ VDD−0.7 V @ −3 mA; VOL ≤ 0.6 V @ 8 mA' },
  PIC_ST_IN: { vih: 0.8 * 3.3, vil: 0.2 * 3.3, src: 'PIC18 Schmitt (ST) giriş: VIH ≥ 0.8·VDD, VIL ≤ 0.2·VDD' },
  EPT20_IN: { vih: 2.0, vil: 0.8, src: 'MC100EPT20 LVTTL: VIH ≥ 2.0 V, VIL ≤ 0.8 V' },
  EP14_SE: { vih: [2.135, 2.420], vil: [1.305, 1.700], src: 'MC100LVEP14 tek uçlu VIH/VIL (CLK_SEL)' },
};

// ============================================================================
// 1) GÜÇ BÜTÇESİ — her yük için typ/max akım (A) ve kaynağı
// ============================================================================
export function powerBudget(o = DEFAULTS) {
  // LVPECL çıkış çifti Thevenin (130/82) ile: VCC'den çekilen toplam (direnç + sürücü)
  const pecl = (lv, which = 'typ') => {
    const i = which === 'max' ? 2 : 1;
    const H = K.pecLineCurrents({ voh: lv.voh[i], vol: lv.vol[1] });
    const voh = lv.voh[i], vol = lv.vol[which === 'max' ? 0 : 1];
    const iR1 = (3.3 - voh) / 130 + (3.3 - vol) / 130;
    const iDrv = (voh / 82 - (3.3 - voh) / 130) + (vol / 82 - (3.3 - vol) / 130);
    return { total: iR1 + iDrv, iR1, iDrv };
  };
  const ep = pecl(LEVELS.EP14_OUT), epM = pecl(LEVELS.EP14_OUT, 'max');
  const e20 = pecl(LEVELS.EPT20_OUT), e20M = pecl(LEVELS.EPT20_OUT, 'max');
  const lmh = pecl(LEVELS.LMH_OUT), lmhM = pecl(LEVELS.LMH_OUT, 'max');
  // Q2 çifti: 150 Ω emetör direnci + 50 Ω AC yük (ortalama DC ≈ VCM/150 ×2)
  const q2 = (2.28 + 1.53) / 150, q2M = (2.405 + 1.70) / 150 + 0.004;

  const loads = {
    '+3V3RF': [
      { ref: 'U14', what: 'MC100LVEP14 iç akım (IEE)', typ: 0.060, max: 0.075, src: 'DS: IEE 45/60/75 mA' },
      { ref: 'U14', what: 'EP14 Q0/Q0̅ → LE Thevenin (R22–R25)', typ: ep.total, max: epM.total, src: 'hesap: R1 akımı + sürücü akımı' },
      { ref: 'U14', what: 'EP14 Q1/Q1̅ → EPT21 Thevenin (R54–R57)', typ: ep.total, max: epM.total, src: 'hesap' },
      { ref: 'U14', what: 'EP14 Q2/Q2̅ 150 Ω emetör + AC yük', typ: q2, max: q2M, src: 'hesap' },
      { ref: 'U12', what: 'MC100EPT20 (harici) ICC', typ: 0.027, max: 0.033, src: 'DS: 22/27/32 mA (85 °C 33)' },
      { ref: 'U12', what: 'EPT20 (harici) çıkış Thevenin (R40–R43)', typ: e20.total, max: e20M.total, src: 'hesap' },
      { ref: 'U13', what: 'MC100EPT20 (MCU) ICC', typ: 0.027, max: 0.033, src: 'DS' },
      { ref: 'U13', what: 'EPT20 (MCU) çıkış Thevenin (R36–R39)', typ: e20.total, max: e20M.total, src: 'hesap' },
      { ref: 'U11', what: 'MC100EPT21 (veri) ICC (ort. H/L)', typ: 0.019, max: 0.030, src: 'DS: ICCH 17, ICCL 21 typ; 30 max' },
      { ref: 'U15', what: 'MC100EPT21 (saat) ICC', typ: 0.019, max: 0.030, src: 'DS' },
      { ref: 'U9', what: 'LMH7322 ICCO (A+B, yük hariç)', typ: 0.0316, max: 0.050, src: 'DS: 15.8 typ / 25 max (sıcakta) ×2' },
      { ref: 'U9', what: 'LMH7322 QA/QA̅ çıkış → Thevenin (R49–R52)', typ: lmh.total, max: lmhM.total, src: 'hesap: VOH 2.2 / VOL 1.8 V' },
      { ref: 'R21', what: 'LEB̅ pull-up', typ: 0.0001, max: 0.0001, src: '' },
      { ref: 'LED3', what: 'Güç LED\'i', typ: 0.0019, max: 0.0021, src: '' },
    ],
    '+3V3D': [
      { ref: 'U18', what: 'PIC18F25K22 @ 64 MHz', typ: 0.009, max: 0.012, src: 'DS D089: 6.35/9 mA @3.0 V (+%10 @3.3 V, + G/Ç)' },
      { ref: 'J7', what: 'SSD1306 OLED modülü', typ: 0.020, max: 0.030, src: 'Ölçüm: tüm piksel 25 mA' },
      { ref: 'U7', what: 'MCP4921', typ: 0.000175, max: 0.00035, src: 'DS: 125/250 µA (+VREF yükü yok)' },
      { ref: 'U10', what: '74LVC1G17 (+anahtarlama)', typ: 0.0005, max: 0.002, src: 'tahmin: f·C·V' },
      { ref: 'U16', what: '74LVC1G14', typ: 0.0005, max: 0.002, src: '' },
      { ref: 'U17', what: '74LVC1G74', typ: 0.0005, max: 0.002, src: '' },
      { ref: 'R31', what: 'Schmitt öngerilim bölücü', typ: 3.3 / 22530, max: 3.3 / 22530, src: '' },
      { ref: 'R66', what: 'I²C pull-up (ort.)', typ: 0.0004, max: 0.0014, src: '' },
      { ref: 'R68', what: 'Enkoder pull-up\'ları', typ: 0.0003, max: 0.001, src: '' },
      { ref: 'LED2', what: 'Güç LED\'i', typ: 0.0019, max: 0.0021, src: '' },
    ],
    '+5VA': [
      { ref: 'U9', what: 'LMH7322 ICCI (A+B)', typ: 0.0126, max: 0.024, src: 'DS: 6.3 typ / 12 max (sıcak) ×2' },
      { ref: 'U8', what: 'OPA197 IQ', typ: 0.001, max: 0.0013, src: 'DS: 1/1.3 mA' },
      { ref: 'U6', what: 'REF3020 IQ + yük (DAC ref 12 µA + Rg ≤ 0.2 mA + bölücüler ≤ 0.37 mA)', typ: 0.0004, max: 0.0007, src: 'DS: 42/50 µA + yük' },
    ],
    '+5V': [
      { ref: 'LED1', what: 'Güç LED\'i', typ: 0.003, max: 0.0033, src: '' },
      { ref: 'R9', what: '+5 V izleme bölücüsü', typ: 5 / 30000, max: 5 / 30000, src: '' },
    ],
    '-5V': [
      { ref: 'U9', what: 'LMH7322 IEE ≈ ICCI + ICCO (iç)', typ: 0.0442, max: 0.074, src: 'DS: IEE belirtilmemiş → ICCI+ICCO varsayıldı' },
      { ref: 'U8', what: 'OPA197 IQ', typ: 0.001, max: 0.0013, src: '' },
      { ref: 'LED4', what: 'Güç LED\'i', typ: 0.003, max: 0.0033, src: '' },
      { ref: 'R12', what: '−5 V izleme bölücüsü', typ: 7.048 / 43000, max: 7.048 / 43000, src: '' },
      { ref: 'R20', what: 'LEB pull-down', typ: 0.0001, max: 0.0001, src: '' },
    ],
  };
  const sum = (arr, k) => arr.reduce((s, x) => s + x[k], 0);
  const rail = {};
  for (const [r, arr] of Object.entries(loads)) rail[r] = { typ: sum(arr, 'typ'), max: sum(arr, 'max') };

  // Regülatör zinciri
  const vin = o.vinAdapter - o.diodeVf;                 // D1 sonrası
  const vinSw = vin - o.diodeVf;                        // D3 sonrası (LM2596)
  const i3v3rf = rail['+3V3RF'], i3v3d = rail['+3V3D'];
  const i5 = { typ: rail['+5V'].typ + rail['+5VA'].typ + i3v3rf.typ + i3v3d.typ + 0.005 * 2, max: rail['+5V'].max + rail['+5VA'].max + i3v3rf.max + i3v3d.max + 0.010 * 2 };
  const iN5 = rail['-5V'];
  const iN9 = { typ: iN5.typ + 0.002, max: iN5.max + 0.003 };   // 7905 IQ

  const reg = {
    U1: { name: 'L7805 (+5 V)', ...K.linearReg({ vin, vout: 5, iout: i5.max, iq: 0.006, thetaJC: 5, thetaCS: 0.5, thetaSA: o.hsTheta7805, ta: o.ta, tjMax: 125 }), iout: i5, vin, need: 2.0 },
    U2: { name: 'LM1117-3.3 (+3V3D)', ...K.linearReg({ vin: 5, vout: 3.3, iout: i3v3d.max, iq: 0.010, thetaJA: o.ldoCopperTheta, ta: o.ta }), iout: i3v3d, vin: 5, need: 1.25 },
    U3: { name: 'LM1117-3.3 (+3V3RF)', ...K.linearReg({ vin: 5, vout: 3.3, iout: i3v3rf.max, iq: 0.010, thetaJA: o.ldoCopperTheta, ta: o.ta }), iout: i3v3rf, vin: 5, need: 1.25 },
    U5: { name: 'L7905 (−5 V)', ...K.linearReg({ vin: 9.03, vout: 5, iout: iN5.max, iq: 0.003, thetaJC: 5, thetaCS: 0.5, thetaSA: o.hsTheta7905, ta: o.ta, tjMax: 125 }), iout: iN5, vin: 9.03, need: 1.4 },
  };
  const bb = K.invBuckBoost({ vin: vinSw, vout: 9.03, iout: iN9.max, L: 33e-6, cout: 470e-6, esr: 0.06, vsat: 1.0, ilim: 3.4 });
  const pIn = vin * i5.max + vin * bb.iin;  // yaklaşık
  const iAdapter = i5.max + bb.iin;
  return { loads, rail, i5, iN5, iN9, reg, bb, vin, vinSw, iAdapter, pIn: o.vinAdapter * iAdapter };
}

// ============================================================================
// 2) ÖRNEKLEME ZAMANLAMASI (yakalama yolu) — ns
// ============================================================================
export function captureTiming(o = DEFAULTS) {
  const tpdMm = K.tpdPsPerMm(2.6) / 1000;  // ns/mm GCPW (εeff ≈ 2.6)
  // Veri yolu: LE↑ (tutma başlar) → çıkış geçerli → EPT21 → DFF D
  const dp = {
    min: 0.60 + 0.8 + 25 * tpdMm,     // LMH latch→Q (min ~0.6 ns varsayımı) + EPT21 min + iz
    typ: 0.89 + 1.4 + 25 * tpdMm,
    max: 0.95 + 2.95 + 30 * tpdMm + 0.1,
  };
  // Saat yolu: C↓ (EP14 Q1) → EPT21 → RC (τ=330·22p) → 74LVC1G14 eşiği (VT−) → tpd → DFF CLK↑
  const tau = 330 * 22e-12 * 1e9 + 0.1;  // ns (+ iz/pin kapasitesi)
  const rcMin = tau * Math.log(3.3 / 1.20), rcMax = (tau * 1.1) * Math.log(3.3 / 0.89); // C toleransı %10
  const cp = {
    min: 0.8 + rcMin + 1.0 + 20 * tpdMm,
    typ: 1.4 + tau * Math.log(3.3 / 1.05) + 2.5 + 20 * tpdMm,
    max: 2.95 + rcMax + 4.6 + 25 * tpdMm,
  };
  const tsu = 1.3, th = 1.2, tco = [2.2, 5.9];   // SN74LVC1G74 @3.3 V
  const setupSlack = cp.min - dp.max - tsu;
  // Tutma penceresinin sonu: LE↓ (C↑) + latch→out min + EPT21 min
  const tLow = (1 - o.strobeDuty) / o.fStrobe * 1e9;
  const releaseMin = 0.70 + 0.8;
  const holdSlack = (tLow + releaseMin) - (cp.max + th);
  const fMaxStrobe = 1 / (2 * (cp.max + th - releaseMin) * 1e-9);   // %50 görev
  return { dp, cp, tsu, th, tco, setupSlack, holdSlack, tLow, fMaxStrobe, tau, rcMin, rcMax };
}

// ============================================================================
// 3) EŞİK SÜRÜCÜ (OPA197 + Riso + CL, çift geri besleme) — döngü kazancı
// ============================================================================
export function thresholdLoop({ Rf = 10e3, Rg = 10e3, Cf = 220e-12, Riso = 20, CL = 11.1e-9, GBW = 10e6, Ro = 60 } = {}) {
  // Op-amp: A(s) = ωt/s (tek kutup, A0 büyük), açık döngü çıkış direnci Ro.
  // Kırık döngü: Vx (iç kaynak) → Ro → OUT → [Riso → VTH(CL)] ; geri besleme: OUT–Cf–INN, VTH–Rf–INN, INN–Rg–AC GND
  const { cx, cadd, cmul, cdiv, cabs, cinv } = K.complex;
  const pts = [];
  let pm = null, fc = null;
  for (let i = 0; i <= 400; i++) {
    const f = Math.pow(10, 2 + i * 6 / 400);
    const w = 2 * Math.PI * f;
    const zCL = cx(0, -1 / (w * CL)), zCf = cx(0, -1 / (w * Cf));
    // Düğüm denklemleri (Vx = 1): bilinmeyenler OUT, VTH, INN — kabaca: INN yükü OUT'a göre küçük kabul edilmez, tam çözüm:
    // Y matrisi
    const g = (z) => cinv(z);
    const yRo = 1 / Ro, yRi = 1 / Riso, yRf = 1 / Rf, yRg = 1 / Rg;
    const yCL = g(zCL), yCf = g(zCf);
    // OUT: (OUT−1)yRo + (OUT−VTH)yRi + (OUT−INN)yCf = 0
    // VTH: (VTH−OUT)yRi + VTH·yCL + (VTH−INN)yRf = 0
    // INN: (INN−OUT)yCf + (INN−VTH)yRf + INN·yRg = 0
    const a11 = cadd(cx(yRo + yRi), yCf), a12 = cx(-yRi), a13 = cmul(cx(-1), yCf);
    const a21 = cx(-yRi), a22 = cadd(cx(yRi + yRf), yCL), a23 = cx(-yRf);
    const a31 = cmul(cx(-1), yCf), a32 = cx(-yRf), a33 = cadd(cx(yRf + yRg), yCf);
    const b1 = cx(yRo);
    // Cramer
    const det3 = (m) => cadd(cadd(
      cmul(m[0][0], K.complex.csub(cmul(m[1][1], m[2][2]), cmul(m[1][2], m[2][1]))),
      cmul(cmul(cx(-1), m[0][1]), K.complex.csub(cmul(m[1][0], m[2][2]), cmul(m[1][2], m[2][0])))),
      cmul(m[0][2], K.complex.csub(cmul(m[1][0], m[2][1]), cmul(m[1][1], m[2][0]))));
    const M = [[a11, a12, a13], [a21, a22, a23], [a31, a32, a33]];
    const D = det3(M);
    const M3 = [[a11, a12, b1], [a21, a22, cx(0)], [a31, a32, cx(0)]];
    const vinn = cdiv(det3(M3), D);
    const A = cdiv(cx(2 * Math.PI * GBW), cx(0, w));
    const T = cmul(A, vinn);     // döngü kazancı
    const mag = cabs(T), ph = Math.atan2(T.im, T.re) * 180 / Math.PI;
    pts.push({ f, magDb: K.db20(mag), ph });
    if (fc === null && mag < 1) { fc = f; pm = 180 + ph; }
  }
  const bw = 1 / (2 * Math.PI * Rf * Cf);
  const settle12 = Math.log(4096 * 2) / (2 * Math.PI * Math.min(bw, fc || bw)) * 1e6; // µs, ½ LSB
  return { pts, fc, pm, bw, settle12, cfMin: 2 * Riso * CL * (1 + Rf / Rg) / Rf };
}

// ============================================================================
// 4) ARAYÜZ (SEVİYE) KONTROLLERİ
// ============================================================================
export function interfaceChecks() {
  const L = LEVELS, out = [];
  const chk = (id, title, nets, cond, detail, src) => out.push({ id, title, nets, ok: !!cond, detail, src });
  // EP14 → LMH7322 LE
  {
    const hiMax = L.EP14_OUT.voh[2], loMin = L.EP14_OUT.vol[0];
    const vdMin = L.EP14_OUT.voh[0] - L.EP14_OUT.vol[2];
    chk('IF-LE', 'MC100LVEP14 Q0/Q0̅ → LMH7322 LEA/LEA̅', ['LE', 'LE_N'],
      hiMax <= L.LMH_LE.vri[1] && loMin >= L.LMH_LE.vri[0] && vdMin >= L.LMH_LE.vdMin && (3.3 - -5) >= 3.3,
      `VOH max ${hiMax} V ≤ VCCO−0.8 = ${L.LMH_LE.vri[1]} V (marj ${((L.LMH_LE.vri[1] - hiMax) * 1000).toFixed(0)} mV); VOL min ${loMin} V ≥ ${L.LMH_LE.vri[0]} V; min fark ${(vdMin * 1000).toFixed(0)} mV ≥ 100 mV; PECL sürüş: VCCO−VEE = 8.3 V ≥ 3.3 V ✓`,
      L.LMH_LE.src);
  }
  // LMH7322 → EPT21
  {
    const cm = (L.LMH_OUT.voh[1] + L.LMH_OUT.vol[1]) / 2, vpp = L.LMH_OUT.voh[0] - L.LMH_OUT.vol[2];
    chk('IF-CMP', 'LMH7322 QA̅/QA (RSPECL) → MC100EPT21 D/D̅', ['CMP_P', 'CMP_N'],
      L.LMH_OUT.voh[2] <= 3.3 && L.LMH_OUT.voh[0] >= L.EPT21_IN.cmr[0] && vpp >= L.EPT21_IN.vppMin,
      `Ortak mod ≈ ${cm.toFixed(2)} V ∈ [1.2, 3.3] V; en kötü salınım ${(vpp * 1000).toFixed(0)} mV ≥ 150 mV; yük 50 Ω → 1.276 V: IOH ≈ 18 mA ≤ 25 mA (abs max)`, L.EPT21_IN.src);
  }
  // EP14 Q1 → EPT21
  chk('IF-CK', 'MC100LVEP14 Q1/Q1̅ → MC100EPT21 (saat)', ['CK_P', 'CK_N'],
    L.EP14_OUT.voh[0] - L.EP14_OUT.vol[2] >= 0.15 && L.EP14_OUT.voh[2] <= 3.3,
    `VPP min ${((L.EP14_OUT.voh[0] - L.EP14_OUT.vol[2]) * 1000).toFixed(0)} mV ≥ 150 mV; seviye 1.3–2.4 V ⊂ VIHCMR`, L.EPT21_IN.src);
  // EPT20 → EP14
  chk('IF-CLK01', 'MC100EPT20 Q/Q̅ → MC100LVEP14 CLK0/CLK1', ['CLK0_P', 'CLK0_N', 'CLK1_P', 'CLK1_N'],
    L.EPT20_OUT.voh[0] - L.EPT20_OUT.vol[2] >= 0.15 && L.EPT20_OUT.voh[0] >= 1.2,
    `VPP min ${((L.EPT20_OUT.voh[0] - L.EPT20_OUT.vol[2]) * 1000).toFixed(0)} mV ≥ 150 mV; VOH ≥ 1.2 V (VIHCMR alt sınır)`, L.EP14_IN.src);
  // PIC CCP1 → EPT20
  chk('IF-MCUCLK', 'PIC CCP1 (LVCMOS) → MC100EPT20 D (LVTTL)', ['MCU_CLK', 'MCU_TTL'],
    L.PIC_OUT.voh >= L.EPT20_IN.vih && L.PIC_OUT.vol <= L.EPT20_IN.vil,
    `VOH ${L.PIC_OUT.voh} V ≥ VIH 2.0 V (marj ${(L.PIC_OUT.voh - 2).toFixed(1)} V); VOL ${L.PIC_OUT.vol} V ≤ VIL 0.8 V; R35 10 kΩ reset anında LOW tanımlar`, L.EPT20_IN.src);
  chk('IF-EXTCLK', '74LVC1G17 Y → MC100EPT20 D', ['EXT_TTL'], L.LVC_OUT.voh >= 2.0 && L.LVC_OUT.vol <= 0.8, 'VOH ≥ 3.1 V ≥ 2.0 V; VOL ≤ 0.2 V ≤ 0.8 V', L.EPT20_IN.src);
  chk('IF-SCH', 'Harici saat öngerilimi → 74LVC1G17 Schmitt', ['SCH_IN'],
    1.396 > L.LVC14_IN.vtn[1] && 1.396 < L.LVC14_IN.vtp[0],
    `Öngerilim 1.396 V: VT− max 1.20 V < 1.396 V < VT+ min 1.48 V → sinyalsizken çıkış durağan. Gerekli giriş ≥ 2·max(1.92−1.396, 1.396−0.89) = ${(2 * Math.max(1.92 - 1.396, 1.396 - 0.89)).toFixed(2)} Vpp`, L.LVC14_IN.src);
  chk('IF-SAMP', 'MC100EPT21 Q (LVTTL) → 74LVC1G74 D', ['SAMPLE_D'], L.EPT21_TTL.voh >= L.LVC_IN.vih && L.EPT21_TTL.vol <= L.LVC_IN.vil,
    'VOH ≥ 2.4 V ≥ 2.0 V; VOL ≤ 0.5 V ≤ 0.8 V', L.EPT21_TTL.src);
  chk('IF-CKDLY', 'MC100EPT21 Q → RC → 74LVC1G14 (Schmitt)', ['CK_TTL', 'CK_DLY'],
    L.EPT21_TTL.voh >= L.LVC14_IN.vtp[1] && L.EPT21_TTL.vol <= L.LVC14_IN.vtn[0],
    `VOH 2.4 V ≥ VT+ max 1.92 V; VOL 0.5 V ≤ VT− min 0.89 V; RC yükü: 330 Ω → IOH ≈ 7 mA (anlık) ✓; Schmitt girişi yavaş kenara dayanıklı`, L.LVC14_IN.src);
  chk('IF-Q', '74LVC1G74 Q → PIC RC1 (ST giriş)', ['SAMPLE_Q'], L.LVC_OUT.voh >= L.PIC_ST_IN.vih, `VOH ≥ 3.1 V ≥ 0.8·VDD = ${L.PIC_ST_IN.vih.toFixed(2)} V`, L.PIC_ST_IN.src);
  chk('IF-STB', 'DFF_CLK → PIC RB0/INT0 (ST giriş)', ['STROBE'], L.LVC_OUT.voh >= L.PIC_ST_IN.vih, `VOH ≥ 3.1 V ≥ ${L.PIC_ST_IN.vih.toFixed(2)} V`, L.PIC_ST_IN.src);
  {
    const vh = 3.3 * 2.7 / 3.9 * (75 / (75 + 2.7 * 1.2 / 3.9 * 0)) , v = 3.25 * (2.7 * 75 / (2.7 + 75)) / (1.2 + 2.7 * 75 / (2.7 + 75));
    chk('IF-SEL', 'PIC RB3 → bölücü → EP14 CLK_SEL (LVPECL tek uçlu)', ['CLKSEL'],
      v >= L.EP14_SE.vih[0] && v <= L.EP14_SE.vih[1],
      `HIGH: 3.25 V·(2.7k∥75k)/(1.2k+2.7k∥75k) = ${v.toFixed(3)} V ∈ [2.135, 2.420] V; LOW: 0 V = cihazın açık-pin varsayılanı (75 kΩ → VEE)`, L.EP14_SE.src);
  }
  chk('IF-DAC', 'PIC SPI → MCP4921 (VIH 0.7·VDD)', ['DAC_SCK', 'DAC_SDI', 'DAC_CS', 'DAC_LDAC'], 2.6 >= 0.7 * 3.3, 'VOH 2.6 V ≥ 2.31 V; SCK 16 MHz ≤ 20 MHz', 'MCP4921 DS21897B');
  chk('IF-REF', 'REF3020 → MCP4921 VREFA (tamponsuz)', ['VREF'], 2.048 <= 3.3, 'VREF 2.048 V ∈ [0, VDD]; GA=1 → VOUT max 2.0475 V ≤ VDD−0.04 V', 'MCP4921');
  chk('IF-OPA', 'OPA197 giriş/çıkış aralığı (±5 V)', ['VDAC', 'VTH'], 2.048 < 5 - 0.125 && -2.048 > -5 + 0.125, 'Giriş 0…2.05 V ⊂ (V−−0.1, V++0.1); çıkış ±2.048 V ⊂ ±(5−0.125) V @10 kΩ', 'OPA197 SBOS737C');
  chk('IF-CMPIN', 'Sinyal/eşik → LMH7322 giriş ortak mod aralığı', ['RF_ATT', 'VTH'], 2.048 <= 3.0 && -2.048 >= -5.2,
    '±2.048 V ⊂ [VEE−0.2, VCCI−2.0] = [−5.2, +3.0] V (pin tablosunun daha sıkı değeri kullanıldı)', 'LMH7322 SNOSAU8I');
  return out;
}

// ============================================================================
// 5) GİRİŞ ZAYIFLATICI GÜÇ / ÖLÇEK
// ============================================================================
export function attenuatorPower(vpk) {
  const pin = vpk * vpk / (2 * 50);
  return {
    vpk, pin, pinDbm: 10 * Math.log10(pin / 1e-3),
    R15: pin / 2, R16: pin / 3, R17: pin / 18, R18: pin / 9,
    ratings: { R15: 0.25, R16: 0.25, R17: 0.1, R18: 0.0625 },
  };
}
