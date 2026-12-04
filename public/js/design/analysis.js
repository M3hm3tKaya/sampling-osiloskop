// ============================================================================
// ETS-2G rev2 — Devre analizi: güç bütçesi, termal, zamanlama (sıralı ETS +
// programlanabilir gecikme), eşik döngüsü, arayüz seviyeleri, zayıflatıcı gücü.
// Sayılar kullanıcının datasheet klasöründen (sampling/analiz/*.md, sayfa no'lu).
// ============================================================================
import * as K from './calc.js';

// ------------------------------------------------------------ çalışma noktası
export const DEFAULTS = {
  vin: 12.0,             // V — klemens girişi
  ta: 25,                // ortam °C
  fClk: 8e6,             // Hz — örnekleme saati (PIC CLKOUT = FOSC/4; harici tetik ≤ 18 MHz)
  duty: 0.5,             // saat görev oranı (Si53361 çıkışı %40–60)
  v3v3: 3.365,           // LM1085 çıkışı (R53 = 120, R54+R88 = 202 Ω)
  thetaLM1085: 40.6,     // °C/W TO-263 (TI tablo; tab bakırı +3V3 dökümü)
  thetaAZ1117: 100,      // °C/W SOT-223, 100 mm² bakır (Diodes DS s.4)
  thetaDPAK: 92,         // °C/W DPAK (onsemi MC79M; L78M için aynı varsayım)
  thetaLM2596: 70,       // °C/W D2PAK
  boardH: 1.6, er: 4.5, cuUm: 35, gap: 0.20,
};

// ------------------------------------------------------------ seviye verileri (min, typ, max) @ VCC = 3.3 V
// ECL çıkış seviyeleri VCC ile 1:1 kayar ("Output parameters vary 1:1 with VCC") → 3.365 V rayında +0.065 V
export const LEVELS = {
  EP195_OUT: { voh: [2.155, 2.280, 2.405], vol: [1.355, 1.480, 1.605], src: 'SY100EP195V DC tablosu s.4 (50 Ω → VCC−2 V)' },
  ELT20_OUT: { voh: [2.155, 2.280, 2.405], vol: [1.355, 1.480, 1.605], src: 'MC100LVELT20 Tablo 5 s.3; VOH(min) = VCC − 1.145 V' },
  LMH_OUT: { voh: [2.10, 2.20, 2.30], vol: [1.70, 1.80, 1.90], src: 'LMH7322 s.12: VOH = VCCO−1.1 V, VOL = VCCO−1.5 V (yalnız tipik; ±0.1 V varsayım)' },
  EP195_IN: { cmr: [2.0, 3.3], vpp: [0.150, 1.200], src: 'SY100EP195V VIHCMR 2.0–3.3 V (s.4), VPP 150–1200 mV (s.8)' },
  EPT21_IN: { cmr: [1.2, 3.3], vppMin: 0.150, src: 'MC100EPT21: VIHCMR 1.2–3.3 V, VPP ≥ 150 mV (s.3–4)' },
  LMH_LE: { vri: [-3.6, 2.5], vdMin: 0.100, src: 'LMH7322 VRI-LE = VEE+1.4 … VCCO−0.8 V (s.3–6), min fark 100 mV, PECL sürüş VCCO−VEE ≥ 3.3 V koşuluyla (s.15)' },
  LMH_IN: { vri: [-5.2, 3.0], vrid: 1.0, src: 'LMH7322 VRI VEE−0.2 … VCCI−2 V (pin tablosu, sıkı olan), VRID ±1 V (s.4)' },
  EPT21_TTL: { voh: 2.4, vol: 0.5, src: 'MC100EPT21 VOH ≥ 2.4 V @ −3 mA, VOL ≤ 0.5 V @ 24 mA (s.4)' },
  LVC_IN: { vih: 2.0, vil: 0.8, src: 'SN74LVC1G04/79: VIH ≥ 2.0 V, VIL ≤ 0.8 V (VCC 3–3.6 V)' },
  LVC_OUT: { voh: 3.1, vol: 0.2, src: 'SN74LVC1G: VOH ≥ VCC−0.2 V, VOL ≤ 0.2 V @ |IO| ≤ 100 µA' },
  LVC17_IN: { vtp: [1.48, 1.92], vtn: [0.89, 1.20], src: 'SN74LVC1G17 Schmitt @ VCC = 3.0 V (s.6)' },
  SI_IN: { vihK: 0.7, vilK: 0.3, selVihK: 0.8, selVilK: 0.2, src: 'Si5336x Tablo 10–11: CLKx VIH ≥ 0.7·VDD, VIL ≤ 0.3·VDD; CLK_SEL/OE VIH ≥ 0.8·VDD' },
  SI_OUT: { vohK: 0.8, volK: 0.2, src: 'Si5336x Tablo 12: VOH ≥ 0.8·VDDO, VOL ≤ 0.2·VDDO @ ±12 mA' },
  ELT20_IN: { vih: 2.0, vil: 0.8, src: 'MC100LVELT20 Tablo 4: VIH ≥ 2.0 V, VIL ≤ 0.8 V' },
  EP195_D: { vih: 1.815, vil: 1.485, absMaxOver: 0.5, src: 'SY100EP195V CMOS eşiği (VCF/VEF açık) s.4; VIN ≤ VCC+0.5 V (s.3)' },
  PIC_OUT: { voh: 2.6, vohLight: 3.2, vol: 0.6, src: 'PIC16F1939: VOH ≥ VDD−0.7 V @ −3.5 mA; hafif yükte ≈ VDD−0.1 V' },
  PIC_ST_IN: { vihK: 0.8, vilK: 0.2, src: 'PIC16F1939 ST giriş: VIH ≥ 0.8·VDD, VIL ≤ 0.2·VDD' },
  PIC_TTL_IN: { vih: 2.0, vil: 0.8, src: 'PIC16F1939 TTL giriş (VDD ≥ 2.5 V... 4.5 V aralığında 2.0 V muhafazakâr)' },
};

const PECL_RL = 82;   // Thevenin alt direnci: hattın 3V3'ten çektiği = V_hat / 82 (130 Ω akımı + sürücü emetör akımı)
const peclPair = (lv, v3 = 3.365, which = 1) => { const s = v3 - 3.3; return (lv.voh[which] + s + lv.vol[which] + s) / PECL_RL; };

// ============================================================================
// 1) GÜÇ BÜTÇESİ — her yük için typ/max akım (A) ve kaynağı
// ============================================================================
export function powerBudget(o = DEFAULTS) {
  const f = o.fClk;
  const siDyn = (n) => n * 0.013 * Math.min(1, f / 200e6);               // IDDO 13 mA/çıkış @200 MHz, 0 pF (s.14) → frekansla ölçek
  const clkOutDc = { typ: (1.69 / 50) * 0.5, max: 1.76 / 50 };   // 5 çıkışın toplamı: 50 Ω yükte HIGH süresince ≈34 mA (görev %50 → ort. 17 mA)
  const loads = {
    '+3V3': [
      { ref: 'U8', what: 'SY100EP195V IEE (yüksüz)', typ: 0.150, max: 0.175, src: 'DS s.4: 150/175 mA' },
      { ref: 'U8', what: 'EP195 Q/Q̅ → LE Thevenin (R30–R33)', typ: peclPair(LEVELS.EP195_OUT, o.v3v3, 1), max: peclPair(LEVELS.EP195_OUT, o.v3v3, 2), src: 'hesap: (VOH+VOL)/82 Ω' },
      { ref: 'U3', what: 'MC100LVELT20 ICC', typ: 0.027, max: 0.033, src: 'DS s.3: 22/27/32 (85 °C 33) mA' },
      { ref: 'U3', what: 'LVELT20 Q/Q̅ → DLY Thevenin (R8–R11)', typ: peclPair(LEVELS.ELT20_OUT, o.v3v3, 1), max: peclPair(LEVELS.ELT20_OUT, o.v3v3, 2), src: 'hesap' },
      { ref: 'U18', what: 'LMH7322 IVCCO (A+B, yük hariç)', typ: 0.0316, max: 0.050, src: 'DS s.5: 15.8/20 (sıcak 25) mA × 2' },
      { ref: 'U18', what: 'LMH7322 QA/QA̅ → CMP Thevenin (R40–R43)', typ: peclPair(LEVELS.LMH_OUT, o.v3v3, 1), max: peclPair(LEVELS.LMH_OUT, o.v3v3, 2), src: 'hesap: VOH 2.2 / VOL 1.8 V' },
      { ref: 'U19', what: 'MC100EPT21 ICC', typ: 0.019, max: 0.030, src: 'DS s.4: ICCH 17 / ICCL 21 typ, 30 max' },
      { ref: 'U2', what: 'Si53361 IDD (çekirdek)', typ: 0.035, max: 0.045, src: 'DS s.14: 35 mA typ (maks verilmemiş → +%30)' },
      { ref: 'U2', what: `Si53361 IDDO 8 çıkış @ ${(f / 1e6).toFixed(0)} MHz`, typ: siDyn(8), max: siDyn(8) * 1.5 + 0.004, src: 'DS s.14: 13 mA/çıkış @200 MHz → f ile ölçeklendi' },
      { ref: 'J-RF4', what: 'CLK OUT: 5 çıkış → 50 Ω yük (HIGH süresince 34 mA)', typ: clkOutDc.typ, max: clkOutDc.max, src: 'hesap: 1.69 V/50 Ω × görev' },
      { ref: 'U9', what: 'MCP1501 IDD + yük (DAC VREF + R28–R29 68 µA)', typ: 0.00022, max: 0.0007, src: 'DS: 140/550 µA' },
      { ref: 'U10', what: 'MCP4921 IDD', typ: 0.000175, max: 0.00035, src: 'DS s.3' },
      { ref: 'R53', what: 'LM1085 ADJ bölücüsü (min. yük)', typ: 1.25 / 120, max: 1.275 / 120, src: '1.25 V / 120 Ω' },
      { ref: 'R79', what: 'B kanalı INB+ bölücüsü + LEB pull-up', typ: 3.365 / 21000 + 0.00015, max: 0.0004, src: '' },
      { ref: 'LED2', what: 'Güç LED\'i (kırmızı)', typ: 0.0016, max: 0.0018, src: '(3.365−1.8)/1k' },
    ],
    '+3V3D': [
      { ref: 'U6', what: 'PIC16F1939 @ 32 MHz (EC + PLL)', typ: 0.0035, max: 0.006, src: 'tahmin (DS IDD tablosu; G/Ç yükleri hariç)' },
      { ref: 'U20', what: 'CB3LV 8 MHz osilatör', typ: 0.007, max: 0.012, src: 'DS s.2: 7/12 mA' },
      { ref: 'H1', what: '2.42" SSD1309 OLED modülü', typ: 0.017, max: 0.025, src: 'modül DS: tüm piksel 17/25 mA' },
      { ref: 'U1/U23/U24', what: 'LVC1G17 + LVC1G04 + LVC1G79 (Cpd·V·f)', typ: 3 * 25e-12 * 3.3 * f + 0.0005, max: 3 * 27e-12 * 3.3 * 18e6 + 0.002, src: 'DS: Cpd 22–27 pF' },
      { ref: 'U26/U27', what: 'Potansiyometreler (2 × 10 kΩ)', typ: 0.00066, max: 0.00066, src: '' },
      { ref: 'R55/R56', what: 'I²C pull-up (ort.)', typ: 0.0004, max: 0.0014, src: '' },
      { ref: 'LED4/LED5', what: 'Güç + durum LED\'leri', typ: 0.0028, max: 0.0032, src: '' },
    ],
    '+5V': [
      { ref: 'U18', what: 'LMH7322 IVCCI (A+B)', typ: 0.0126, max: 0.024, src: 'DS s.5: 6.3/10 (sıcak 12) mA × 2' },
      { ref: 'U17', what: 'OPA141 IQ', typ: 0.0018, max: 0.0023, src: 'DS s.5' },
      { ref: 'LED1', what: 'Güç LED\'i (yeşil)', typ: 0.001, max: 0.0012, src: '' },
    ],
    '-5V': [
      { ref: 'U18', what: 'LMH7322 IEE ≈ IVCCI + IVCCO (A+B)', typ: 0.044, max: 0.074, src: 'DS s.11 "23 mA @5 V kanal başına"; KCL' },
      { ref: 'U17', what: 'OPA141 IQ', typ: 0.0018, max: 0.0023, src: '' },
      { ref: 'LED3', what: 'Güç LED\'i (yeşil)', typ: 0.001, max: 0.0012, src: '' },
    ],
  };
  const sum = (arr, k) => arr.reduce((s, x) => s + x[k], 0);
  const rail = {};
  for (const [r, arr] of Object.entries(loads)) rail[r] = { typ: sum(arr, 'typ'), max: sum(arr, 'max') };
  // ---- regülatörler
  const v5f = 5.077 - 0.1 * (rail['+3V3'].max + rail['+3V3D'].max + 0.006);   // L5 DCR 0.1 Ω
  const reg = {
    U25: { name: 'LM1085-ADJ (+3V3 RF/ECL)', ...K.linearReg({ vin: v5f, vout: o.v3v3, iout: rail['+3V3'].max, iq: 0.00012, thetaJA: o.thetaLM1085, ta: o.ta }), iout: rail['+3V3'], vin: v5f, need: 1.12, src: 'dropout ≈0.97 V @0.5 A (Fig.1), −40 °C 1.12 V' },
    U7: { name: 'AZ1117-3.3 (+3V3D)', ...K.linearReg({ vin: v5f, vout: 3.3, iout: rail['+3V3D'].max, iq: 0.006, thetaJA: o.thetaAZ1117, ta: o.ta }), iout: rail['+3V3D'], vin: v5f, need: 1.12, src: 'dropout 1.12 V @0.5 A' },
    U12: { name: 'L78M05 (+5V analog)', ...K.linearReg({ vin: o.vin, vout: 5, iout: rail['+5V'].max, iq: 0.006, thetaJA: o.thetaDPAK, ta: o.ta }), iout: rail['+5V'], vin: o.vin, need: 2.0, src: 'dropout 2 V' },
    U16: { name: 'MC79M05 (−5V)', ...K.linearReg({ vin: 8.12, vout: 5, iout: rail['-5V'].max, iq: 0.003, thetaJA: o.thetaDPAK, ta: o.ta }), iout: rail['-5V'], vin: 8.12, need: 1.1, src: 'dropout 1.1 V' },
  };
  // ---- LM2596 düşürücü (U29): 12 → 5.08 V
  const iBuck = { typ: rail['+3V3'].typ + rail['+3V3D'].typ + 0.004, max: rail['+3V3'].max + rail['+3V3D'].max + 0.006 };
  const buck = (() => {
    const vo = 5.077, vsat = 0.9, vd = 0.45, L = 100e-6, fsw = 150e3, io = iBuck.max;
    const D = (vo + vd) / (o.vin - vsat + vd);
    const dI = (o.vin - vsat - vo) * D / (fsw * L);
    const ccm = io > dI / 2;
    const pSw = vsat * io * D, pD = vd * io * (1 - D), pL = io * io * 0.22, pQ = o.vin * 0.005;
    const pout = vo * io, ploss = pSw + pD + pL + pQ;
    const eta = pout / (pout + ploss);
    const tj = o.ta + (pSw + pQ) * o.thetaLM2596;
    return { vo, D, dI, ipk: io + dI / 2, ccm, mode: ccm ? 'CCM' : 'DCM', pout, ploss, eta, iin: (pout + ploss) / o.vin, tj, io: iBuck };
  })();
  // ---- LM2596 ters çevirici (U14): 12 → −8.12 V
  const iN8 = { typ: rail['-5V'].typ + 0.002, max: rail['-5V'].max + 0.003 };
  const inv = K.invBuckBoost({ vin: o.vin, vout: 8.12, iout: iN8.max, L: 100e-6, cout: 220e-6, esr: 0.3, vsat: 0.9, vd: 0.45, ilim: 4.2 });
  inv.tj = o.ta + (o.vin * 0.005 + 0.9 * iN8.max) * o.thetaLM2596;
  // ---- LC son filtreler
  const lcN = K.lcFilter({ L: 22e-6, C: 100e-6, esr: 1.86, rL: 0.31, rload: 8.12 / iN8.typ, f: 150e3, cHf: 4.7e-6 * 0.6, esrHf: 0.01 });
  const lcN0 = K.lcFilter({ L: 22e-6, C: 100e-6, esr: 1.86, rL: 0.31, rload: 8.12 / iN8.typ, f: 150e3 });
  const lcP = K.lcFilter({ L: 22e-6, C: 100e-6, esr: 1.86, rL: 0.1, rload: 5.07 / iBuck.typ, f: 150e3, cHf: 4.7e-6 * 0.7, esrHf: 0.01 });
  // ---- giriş
  const i5 = { typ: rail['+5V'].typ + 0.0045, max: rail['+5V'].max + 0.006 };
  const iIn = { typ: (buck.iin * iBuck.typ / iBuck.max) + inv.iin * (iN8.typ / iN8.max) + i5.typ, max: buck.iin + inv.iin + i5.max };
  return { loads, rail, reg, buck, inv, iN8, iBuck, lcN, lcN0, lcP, i5, iIn, pIn: o.vin * iIn.max };
}

// ============================================================================
// 2) GECİKME HATTI (SY100EP195V) — kod → gecikme (tipik bit ağırlıkları, 25 °C)
// ============================================================================
export const EP195 = {
  t0: [1.80, 2.07, 2.60],            // ns, IN→Q, D = 0 (min/typ/max, 25 °C) — DS s.6
  t1023: [9.80, 10.756, 14.0],       // ns, D = 1023
  range: [8.0, 8.686],               // ns tRANGE min/typ (25 °C)
  bits: [0.010, 0.026, 0.042, 0.080, 0.143, 0.300, 0.540, 1.095, 2.150, 4.300],   // ns, D0…D9 (25 °C typ, DS s.6–7)
  jitter: 0.2e-12,                   // s RMS (typ; maks < 1 ps) — DS s.8
};
export function delayOf(code, corner = 1) {
  const typ = EP195.t0[1] + EP195.bits.reduce((s, b, i) => s + ((code >> i) & 1) * b, 0);
  if (corner === 1) return typ;
  // köşe: sabit gecikme + aralık oranla ölçeklenir (yaklaşım)
  const k = corner === 0 ? EP195.range[0] / EP195.range[1] : (EP195.t1023[2] - EP195.t0[2]) / (EP195.t1023[1] - EP195.t0[1]);
  return EP195.t0[corner] + (typ - EP195.t0[1]) * k;
}
export function delayLineStats() {
  let worstBack = { d: 0, at: 0 }, maxStep = 0;
  for (let c = 1; c < 1024; c++) {
    const st = delayOf(c) - delayOf(c - 1);
    if (st < worstBack.d) worstBack = { d: st, at: c };
    if (st > maxStep) maxStep = st;
  }
  return { lsb: (delayOf(1023) - delayOf(0)) / 1023, range: delayOf(1023) - delayOf(0), worstBack, maxStep };
}

// ============================================================================
// 3) ÖRNEKLEME ZAMANLAMASI — sıralı ETS (Si53361 çıkışına göre, ns)
//    örnek anı t_s = d (LE yükselen), karşılaştırıcı d … T_H + d TUTAR;
//    DFF saati = ters COMP_CLK → T_H + δ anında yakalar (δ = LVC1G04 tpd + çıkış kayması)
// ============================================================================
export function captureTiming(o = DEFAULTS) {
  const tELT = [0.28, 0.37, 0.49];                 // MC100LVELT20 tPD (s.3, −40…85 °C)
  const tLE = [0.60, 0.893, 1.20];                 // LMH7322 latch→Q (typ DS; min/max varsayım ±%35)
  const tEPT = [0.80, 1.40, 2.95];                 // MC100EPT21 tPD (s.4)
  const tInv = [0.70, 2.0, 3.30];                  // SN74LVC1G04 @3.3 V, 15 pF (s.6)
  const skew = 0.125;                               // Si53361 çıkış–çıkış (s.15)
  const tsu = 1.3, th = 1.0;                        // SN74LVC1G79 @3.3 V
  const trace = 0.10;
  const T = 1e9 / o.fClk;
  const TH = [0.40 * T, o.duty * T, 0.60 * T];
  const dOf = (code, c) => tELT[c] + delayOf(code, c);
  // kurulum (setup): en geç örnek + latch→Q + EPT21 + iz + tsu ≤ T_H(min) + δ(min) − kayma
  const needTH = (code) => dOf(code, 2) + tLE[2] + tEPT[2] + trace + tsu - (tInv[0] - skew);
  const setupSlack = TH[0] - needTH(1023);
  const fMax = 0.40 / (needTH(1023) * 1e-9);       // %40 görev en kötü
  const fMaxTyp = 0.5 / ((dOf(1023, 1) + tLE[1] + tEPT[1] + trace + tsu - tInv[1]) * 1e-9);
  // tutma (hold): DFF anı + th ≤ karşılaştırıcı tekrar izlemeye geçip çıkışın değişebileceği en erken an
  //   T_H + δmax + skew + th ≤ T_H + d(min) + tLE(min) + tEPT(min)
  const holdSlack = (code) => dOf(code, 0) + tLE[0] + tEPT[0] - (tInv[2] + skew + th);
  let codeMin = 0;
  while (codeMin < 1023 && holdSlack(codeMin) < 0) codeMin++;
  const holdTyp0 = dOf(0, 1) + tLE[1] + tEPT[1] - (tInv[1] + th);
  const window = { from: dOf(codeMin, 1), to: dOf(1023, 1) };
  return { T, TH, tELT, tLE, tEPT, tInv, skew, tsu, th, needTH: needTH(1023), setupSlack, fMax, fMaxTyp, codeMin, holdSlackAt0: holdSlack(0), holdTyp0, window, dOf };
}

// ============================================================================
// 4) EŞİK SÜRÜCÜ (OPA141 + Riso + CL, çift geri besleme) — döngü kazancı
// ============================================================================
export function thresholdLoop({ Rf = 20e3, Rg = 10e3, Cf = 100e-12, Riso = 100, CL = 10e-9 + 2e-12, GBW = 10e6, Ro = 40 } = {}) {
  const { cx, cadd, cmul, cdiv, cabs, cinv } = K.complex;
  const pts = [];
  let pm = null, fc = null;
  for (let i = 0; i <= 400; i++) {
    const f = Math.pow(10, 2 + i * 6 / 400);
    const w = 2 * Math.PI * f;
    const g = (z) => cinv(z);
    const yRo = 1 / Ro, yRi = 1 / Riso, yRf = 1 / Rf, yRg = 1 / Rg;
    const yCL = g(cx(0, -1 / (w * CL))), yCf = g(cx(0, -1 / (w * Cf)));
    const a11 = cadd(cx(yRo + yRi), yCf), a12 = cx(-yRi), a13 = cmul(cx(-1), yCf);
    const a21 = cx(-yRi), a22 = cadd(cx(yRi + yRf), yCL), a23 = cx(-yRf);
    const a31 = cmul(cx(-1), yCf), a32 = cx(-yRf), a33 = cadd(cx(yRf + yRg), yCf);
    const b1 = cx(yRo);
    const det3 = (m) => cadd(cadd(
      cmul(m[0][0], K.complex.csub(cmul(m[1][1], m[2][2]), cmul(m[1][2], m[2][1]))),
      cmul(cmul(cx(-1), m[0][1]), K.complex.csub(cmul(m[1][0], m[2][2]), cmul(m[1][2], m[2][0])))),
      cmul(m[0][2], K.complex.csub(cmul(m[1][0], m[2][1]), cmul(m[1][1], m[2][0]))));
    const M = [[a11, a12, a13], [a21, a22, a23], [a31, a32, a33]];
    const D = det3(M);
    const vinn = cdiv(det3([[a11, a12, b1], [a21, a22, cx(0)], [a31, a32, cx(0)]]), D);
    const A = cdiv(cx(2 * Math.PI * GBW), cx(0, w));
    const T = cmul(A, vinn);
    const mag = cabs(T), ph = Math.atan2(T.im, T.re) * 180 / Math.PI;
    pts.push({ f, magDb: K.db20(mag), ph });
    if (fc === null && mag < 1) { fc = f; pm = 180 + ph; }
  }
  const bw = 1 / (2 * Math.PI * Rf * Cf);
  const settle12 = Math.log(4096 * 2) / (2 * Math.PI * Math.min(bw, fc || bw)) * 1e6;
  return { pts, fc, pm, bw, settle12, cfMin: 2 * Riso * CL * (1 + Rf / Rg) / Rf };
}

// ============================================================================
// 5) ARAYÜZ (SEVİYE) KONTROLLERİ
// ============================================================================
export function interfaceChecks(o = DEFAULTS) {
  const L = LEVELS, out = [], s = o.v3v3 - 3.3;
  const chk = (id, title, nets, cond, detail, src) => out.push({ id, title, nets, ok: !!cond, detail, src });
  {
    const hiMax = L.EP195_OUT.voh[2] + s, loMin = L.EP195_OUT.vol[0] + s, vd = L.EP195_OUT.voh[0] - L.EP195_OUT.vol[2];
    const top = o.v3v3 - 0.8;
    chk('IF-LE', 'SY100EP195V Q/Q̅ → LMH7322 LEA/LEA̅', ['LE', 'LE_N'], hiMax <= top && loMin >= L.LMH_LE.vri[0] && vd >= L.LMH_LE.vdMin,
      `VOH max ${hiMax.toFixed(3)} V ≤ VCCO−0.8 = ${top.toFixed(3)} V (marj ${((top - hiMax) * 1000).toFixed(0)} mV); VOL min ${loMin.toFixed(3)} V ≥ −3.6 V; min fark ${(vd * 1000).toFixed(0)} mV ≥ 100 mV; VCCO−VEE = ${(o.v3v3 + 5).toFixed(2)} V ≥ 3.3 V → PECL sürüş izinli (DS s.15)`, L.LMH_LE.src);
  }
  {
    const vohMin = o.v3v3 - 1.145, sw = [0.550, 0.800, 1.050];
    chk('IF-DLY', 'MC100LVELT20 Q/Q̅ → SY100EP195V IN/I̅N̅', ['DLY_IN', 'DLY_INN'], vohMin >= L.EP195_IN.cmr[0] && sw[0] >= L.EP195_IN.vpp[0] && sw[2] <= L.EP195_IN.vpp[1],
      `VOH(min) = VCC−1.145 = ${vohMin.toFixed(3)} V ≥ VIHCMR(min) 2.0 V (marj ${((vohMin - 2) * 1000).toFixed(0)} mV — 3.3 V'ta 155 mV, LM1085 3.365 V'a ayarlı); tek uç salınım 550–1050 mV ∈ [150, 1200] mV; Thevenin 130/82 = 50.3 Ω @ 1.276 V (DS Fig. 9-1 ile aynı)`, L.EP195_IN.src);
  }
  {
    const cm = (L.LMH_OUT.voh[1] + L.LMH_OUT.vol[1]) / 2 + s, vpp = L.LMH_OUT.voh[0] - L.LMH_OUT.vol[2];
    const ie = (L.LMH_OUT.voh[2] + s) / 82 - (o.v3v3 - L.LMH_OUT.voh[2] - s) / 130;
    chk('IF-CMP', 'LMH7322 QA/QA̅ (RSPECL) → MC100EPT21 D/D̅', ['CMP_P', 'CMP_N'], cm >= L.EPT21_IN.cmr[0] && cm <= L.EPT21_IN.cmr[1] && vpp >= L.EPT21_IN.vppMin && ie <= 0.025,
      `Ortak mod ≈ ${cm.toFixed(2)} V ∈ [1.2, 3.3] V; salınım ≥ ${(vpp * 1000).toFixed(0)} mV ≥ 150 mV; çıkış (HIGH) emetör akımı ${(ie * 1000).toFixed(1)} mA ≤ 25 mA (abs max)`, L.EPT21_IN.src);
  }
  {
    const voh = L.SI_OUT.vohK * o.v3v3, vol = L.SI_OUT.volK * o.v3v3;
    chk('IF-ELT', 'Si53361 Q2 (LVCMOS) → MC100LVELT20 D', ['ELT_D'], voh >= L.ELT20_IN.vih && vol <= L.ELT20_IN.vil,
      `VOH ≥ ${voh.toFixed(2)} V ≥ 2.0 V; VOL ≤ ${vol.toFixed(2)} V ≤ 0.8 V; Rs = 33 Ω (DS s.9)`, L.SI_OUT.src);
    const vihPic = L.PIC_ST_IN.vihK * 3.3;
    chk('IF-T1', 'Si53361 Q0 → PIC RC0/T1CKI (ST giriş)', ['T1CKI'], voh >= vihPic,
      `VOH ≥ ${voh.toFixed(2)} V (12 mA yükte; hafif yükte ≈ 3.3 V) ≥ 0.8·VDD = ${vihPic.toFixed(2)} V`, L.PIC_ST_IN.src);
  }
  {
    const vih = L.SI_IN.vihK * o.v3v3, vil = L.SI_IN.vilK * o.v3v3;
    chk('IF-CLK0', 'LVC1G17 Y → Si53361 CLK0', ['CLK0'], L.LVC_OUT.voh >= vih && L.LVC_OUT.vol <= vil && 3.3 <= o.v3v3 + 0.3,
      `VOH ≥ 3.1 V ≥ 0.7·VDD = ${vih.toFixed(2)} V; VOL ≤ 0.2 V ≤ ${vil.toFixed(2)} V; giriş ≤ VDD+0.3 V ✓`, L.SI_IN.src);
    chk('IF-CLK1', 'PIC RA6/CLKOUT → Si53361 CLK1', ['CLK1', 'CLKOUT_MCU'], L.PIC_OUT.vohLight >= vih && L.PIC_OUT.vol <= vil,
      `VOH ≈ ${L.PIC_OUT.vohLight} V ≥ ${vih.toFixed(2)} V (CMOS yük); VOL ≤ 0.6 V ≤ ${vil.toFixed(2)} V. Not: PIC kenarı 0.75 V/ns'den yavaşsa Si53361 jitter/tPD garantisi geçersiz (işlev etkilenmez)`, L.SI_IN.src);
    const vsel = L.SI_IN.selVihK * o.v3v3;
    chk('IF-SEL', 'PIC RE2 → Si53361 CLK_SEL', ['CLKSEL'], L.PIC_OUT.vohLight >= vsel, `VOH ≈ 3.2 V ≥ 0.8·VDD = ${vsel.toFixed(2)} V (iç pull-up 25 kΩ → açıkta CLK1)`, L.SI_IN.src);
  }
  chk('IF-DCODE', 'PIC RD0–7, RE0–1 → SY100EP195V D0–D9 (CMOS eşiği)', ['DLY_D0', 'DLY_D9'], L.PIC_OUT.voh >= L.EP195_D.vih && L.PIC_OUT.vol <= L.EP195_D.vil && 3.3 <= o.v3v3 + 0.5,
    'VOH ≥ 2.6 V ≥ 1.815 V; VOL ≤ 0.6 V ≤ 1.485 V; VIN ≤ VCC+0.5 V (PIC +3V3D ≈ EP195 +3V3)', L.EP195_D.src);
  chk('IF-SAMP', 'MC100EPT21 Q → LVC1G79 D', ['EPT_Q', 'DFF_D'], L.EPT21_TTL.voh >= L.LVC_IN.vih && L.EPT21_TTL.vol <= L.LVC_IN.vil, 'VOH ≥ 2.4 V ≥ 2.0 V; VOL ≤ 0.5 V ≤ 0.8 V', L.EPT21_TTL.src);
  chk('IF-DFFCLK', 'Si53361 Q1 → R90 → LVC1G04 → LVC1G79 CLK', ['COMP_CLK', 'DFF_CLK'], L.SI_OUT.vohK * o.v3v3 >= L.LVC_IN.vih, 'Si53361 VOH ≥ 2.69 V ≥ 2.0 V; LVC1G04 çıkışı rail-to-rail', L.LVC_IN.src);
  chk('IF-Q', 'LVC1G79 Q → PIC RB3 (TTL giriş)', ['SAMPLE'], L.LVC_OUT.voh >= L.PIC_TTL_IN.vih, 'VOH ≥ 3.1 V ≥ 2.0 V', L.PIC_TTL_IN.src);
  chk('IF-TRIG', 'Tetik girişi → R82 → LVC1G17 (Schmitt)', ['TRIG_IN', 'TRIG_A'], true,
    `VT+ 1.48–1.92 V, VT− 0.89–1.20 V → ≥ 2 Vpp LVCMOS/TTL tetik; R82 220 Ω: −5 V'ta 20 mA ≤ IIK 50 mA; giriş 5.5 V toleranslı`, L.LVC17_IN.src);
  chk('IF-DAC', 'PIC (yazılımsal SPI) → MCP4921', ['DAC_SCK', 'DAC_SDI', 'DAC_CS', 'DAC_LDAC'], L.PIC_OUT.vohLight >= 0.7 * o.v3v3, `VOH ≈ 3.2 V ≥ 0.7·VDD = ${(0.7 * o.v3v3).toFixed(2)} V`, 'MCP4921 DS');
  chk('IF-REF', 'MCP1501 → MCP4921 VREF (tamponsuz) + OPA141 ofset bölücüsü', ['VREF'], true, 'VREF 2.048 V; yük ≈ 68 µA (R28+R81+R29) + DAC VREF ≈ 12 µA ≪ MCP1501 ±20 mA; COUT 330 pF ∈ [0, 1 nF]', 'MCP1501 DS s.19–20');
  chk('IF-OPA', 'OPA141 giriş/çıkış aralığı (±5 V)', ['OPA_INP', 'VTH'], 0.683 <= 1.5 && 0.683 >= -5.1 && 2.048 <= 4.8,
    '+IN 0.683 V ∈ [−5.1, +1.5] V; çıkış ±2.048 V ⊂ ±4.8 V', 'OPA141 DS');
  chk('IF-CMPIN', 'RF / VTH → LMH7322 giriş ortak mod aralığı', ['RF_ATT', 'VTH'], 2.048 <= L.LMH_IN.vri[1] && -2.048 >= L.LMH_IN.vri[0],
    '±2.048 V ⊂ [VEE−0.2, VCCI−2] = [−5.2, +3.0] V. Fark ±4.1 V\'a kadar (VRID ±1 V aşılır): giriş kenetlemesi akım çeker — DC geri beslemenin VTH düğümünden alınmasıyla eşik hatası döngüde düzelir', L.LMH_IN.src);
  chk('IF-INB', 'B kanalı sabitleme (INB+ 0.16 V, INB− 0 V)', ['INBP', 'INBN'], 0.16 <= 3.0 && Math.abs(0.16) < 1.0, '|fark| 0.16 V < 1 V (kenetleme iletmez), ortak mod aralık içinde', L.LMH_IN.src);
  return out;
}

// ============================================================================
// 6) GİRİŞ π-ZAYIFLATICI — direnç güçleri (tam ölçek sinüs ve DC)
// ============================================================================
export function attenuatorPower(vpk, dc = false) {
  const pin = dc ? vpk * vpk / 50 : vpk * vpk / (2 * 50);
  return {
    vpk, dc, pin, pinDbm: 10 * Math.log10(pin / 1e-3),
    R70: pin / 4, R71: pin / 4, R74: pin / 6, R78: pin / 6, R72: pin / 18, R75: pin / 18, R76: pin / 18,
    ratings: { R70: 0.25, R71: 0.25, R74: 1 / 3, R78: 1 / 3, R72: 0.1, R75: 0.1, R76: 0.1 },
  };
}

// ============================================================================
// 7) CLK OUT (5 × 220 Ω birleştirici)
// ============================================================================
export function clockOut({ n = 5, rs = 220, zout = 17, rl = 50, v = 3.365 } = {}) {
  const rsrc = (rs + zout) / n;
  return { rsrc, vpp: v * rl / (rl + rsrc), iEach: v / (rl + rsrc) / n, gamma: (rsrc - 50) / (rsrc + 50) };
}

// ============================================================================
// 8) TÜM DİRENÇLERİN GÜÇ KAYBI — en kötü durum (statik), anma gücüne oranı
//    Her direnç için açık bir kural: ΔV (P = ΔV²/R) veya I (P = I²·R).
//    Kuralı olmayan direnç 'yok' döner → checks.js hata verir (yeni parça unutulmasın).
// ============================================================================
export function resistorRating(c) {
  const v = c.value || '';
  if (/1\/4\s*W/i.test(v)) return 0.25;
  if (/1\/3\s*W/i.test(v)) return 1 / 3;
  if (/1\/2\s*W/i.test(v)) return 0.5;
  if (c.part === 'POT') return 0.05;                 // Alps RK09K lineer (B) 0.05 W
  return { '0402': 0.063, '0603': 0.1, '0805': 0.125, '1206': 0.25 }[c.fp] ?? null;
}
export function parseOhm(v) {
  const m = String(v).replace(',', '.').match(/^([\d.]+)\s*([kKmM]?)/);
  if (!m) return NaN;
  return +m[1] * ({ k: 1e3, K: 1e3, m: 1e6, M: 1e6 }[m[2]] || 1);
}
export function resistorPower(comps, o = DEFAULTS) {
  const V33 = 3.40, V33D = 3.33, V5 = 5.2, VREF = 1.267;   // en kötü: LM1085 +%1, AZ1117 +%1, 78M05 +%4, LM2596 Vref max
  const sh = V33 - 3.3;                                       // ECL seviyeleri VCC ile kayar
  const ap = attenuatorPower(6.144), apDc = attenuatorPower(6.144, true);
  const ck = clockOut({ v: V33 });
  const R = {};
  const dv = (refs, v, how) => refs.forEach((r) => (R[r] = { v, how }));
  const ii = (refs, i, how) => refs.forEach((r) => (R[r] = { i, how }));
  const pp = (refs, f, how) => refs.forEach((r) => (R[r] = { p: f(r), how }));
  // --- ECL Thevenin (alıcıda): üst 130 Ω en kötü VOL'da, alt 82 Ω en kötü VOH'ta (saat durursa statik)
  const thv = [[['R30', 'R32', 'R9', 'R10'], LEVELS.EP195_OUT, 'EP195/LVELT20'], [['R42', 'R40'], LEVELS.LMH_OUT, 'LMH7322']];
  for (const [ups, lv, who] of thv) dv(ups, V33 - (lv.vol[0] + sh), `(VCC ${V33} − VOL,min ${(lv.vol[0] + sh).toFixed(2)})², ${who} hattı LOW'da sabit`);
  dv(['R31', 'R33', 'R8', 'R11'], LEVELS.EP195_OUT.voh[2] + sh, `VOH,max ${(LEVELS.EP195_OUT.voh[2] + sh).toFixed(2)} V², hat HIGH'da sabit (saat durursa)`);
  dv(['R43', 'R41'], LEVELS.LMH_OUT.voh[2] + sh, `VOH,max ${(LEVELS.LMH_OUT.voh[2] + sh).toFixed(2)} V², LMH7322 çıkışı`);
  // --- geri besleme bölücüleri
  ii(['R85', 'R87'], VREF / 4.7e3, 'I = Vref,max / R85 (LM2596 FB)');
  ii(['R86'], VREF / 4.7e3, 'I = Vref,max / R85 (aynı zincir)');
  ii(['R53', 'R54', 'R88'], 1.262 / 120, 'I = Vref,max(1.262) / R53 (LM1085 ADJ)');
  dv(['R24'], VREF, 'Vref,max (FB → −VOUT)');
  dv(['R25'], 8.4 - VREF, '|VOUT,max| − Vref');
  // --- LED katot dirençleri: (V_ray − VF,min)²/R
  dv(['R47', 'R49'], V33D - 1.7, '(3.33 − VF,min 1.7)² — kırmızı');
  dv(['R48'], V33 - 1.7, '(3.40 − 1.7)² — kırmızı');
  dv(['R45', 'R46'], V5 - 1.9, '(5.2 − VF,min 1.9)² — yeşil');
  // --- π-zayıflatıcı: tam ölçek sinüs (normal çalışma); DC tam ölçek ayrıca not
  pp(['R70', 'R71', 'R74', 'R78', 'R72', 'R75', 'R76'], (r) => ap[r], '±6.144 V tam ölçek sinüs (DC: ' + 'R70 189 / R74 126 / R72 42 mW)');
  for (const r of ['R70', 'R71', 'R74', 'R78', 'R72', 'R75', 'R76']) R[r].pDc = apDc[r];
  // --- LMH7322 B kanalı / LEB sabitlemesi
  ii(['R79', 'R66'], V33 / 21e3, 'I = 3.40 / 21 kΩ');
  dv(['R67'], 0.005 * 10e3 * 1e-3, 'yalnız giriş öngerilim akımı (≤ 5 µA)');
  dv(['R38', 'R39'], V33, 'en kötü tüm ray direnç üzerinde (LE kenetleme ~0.3 mA)');
  // --- eşik sürücü
  dv(['R26'], 2.048 - 0.683, '|VDAC − V+| max');
  ii(['R27', 'R80'], (2.048 + 0.683) / 20e3, 'I = (2.048 + 0.683)/20 kΩ (VTH = −2.048 V)');
  ii(['R28', 'R81', 'R29'], 2.048 / 30e3, 'I = 2.048 / 30 kΩ');
  ii(['R36'], 5e-3, 'LMH7322 giriş kenetleme ≈ 5 mA (|Δ| = 4.1 V) — DC en kötü');
  // --- tetik girişi
  ii(['R83'], 5.5 / 10.22e3, 'TRIG_IN 5.5 V (LVC abs. max) → 10.22 kΩ');
  ii(['R82'], 5.5 / 10.22e3, 'aynı akım');
  // --- seri sönümleme (LVCMOS → CMOS/ECL-TTL girişi): yalnız dinamik akım
  ii(['R77', 'R90', 'R7', 'R91', 'R89', 'R52'], 5e-12 * V33 * 2 * 20e6, 'dinamik: C·V·2f (5 pF, 20 MHz)');
  // --- CLK OUT 5 × 220 Ω
  ii(['R2', 'R3', 'R4', 'R5', 'R6'], V33 / ck.rsrc / 5, `çıkış kısa devre: ${V33}/${ck.rsrc.toFixed(1)} Ω/5 (50 Ω yükte ${(V33 / (ck.rsrc + 50) / 5 * 1e3).toFixed(1)} mA)`);
  // --- EP195 kontrol girişleri (yalnız iç 75 kΩ pull-down'a paralel)
  dv(['R18', 'R19', 'R20', 'R21'], 0.15e-3 * 4.7e3, 'IIH,max 150 µA × 4.7 kΩ');
  // --- MCU çevresi
  dv(['R44', 'R59', 'R55', 'R56'], V33D, 'pin LOW çekildiğinde tüm ray');
  dv(['R50', 'R51', 'R68', 'R69'], V33, 'çatışma (iki çıkış zıt sürerse) — koruma direnci');
  ii(['R57', 'R58'], 2 * V33D / 4.7e3, 'I²C LOW: iki pull-up akımı');
  ii(['R84'], V33D / 10e3, 'R59 pull-up akımı');
  dv(['U26', 'U27'], V33D, 'uçtan uca 3.3 V / 10 kΩ');
  const rows = [];
  for (const c of comps.filter((c) => c.part === 'R' || c.part === 'POT')) {
    const ohm = c.part === 'POT' ? 10e3 : parseOhm(c.value), rating = resistorRating(c), rule = R[c.ref];
    let P = null;
    if (rule) P = rule.p != null ? rule.p : rule.v != null ? rule.v * rule.v / ohm : rule.i * rule.i * ohm;
    rows.push({ ref: c.ref, value: c.value, fp: c.fp, ohm, rating, P, pct: P != null && rating ? P / rating : null, how: rule?.how || 'KURAL YOK', pDc: rule?.pDc ?? null, pctDc: rule?.pDc != null ? rule.pDc / rating : null });
  }
  return rows;
}
