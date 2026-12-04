// ============================================================================
// ETS-2G — Şema yerleşimi (6 sayfa) + otomatik etiket / güç sembolü / bağlantı noktası
// Koordinatlar mm (y aşağı), 1.27 mm ızgara. Sayfa boyutu 294.64 × 198.12 mm.
// ============================================================================
import { COMPONENTS, NETS, SHEETS, compByRef } from './design.js';
import { symbolFor, xf, xfDir, DIRV, G } from './symbols.js';

export const SHEET_W = 294.64, SHEET_H = 198.12;
export const POWER_NETS = new Set(['GND', '+12V', '+5V0', '+5V0F', '+5V', '+3V3', '+3V3D', '-8V', '-8VF', '-5V']);
export const NEG_NETS = new Set(['-5V', '-8V', '-8VF']);
const POT = { '+12V': 12, '+5V0': 5.08, '+5V0F': 5.07, '+5V': 5, '+3V3': 3.365, '+3V3D': 3.3, GND: 0, '-5V': -5, '-8V': -8.12, '-8VF': -8.11, VREF: 2.048, SW_P: 6, SW_N: 0.5 };
const r2 = (v) => Math.round(v * 1000) / 1000;
const key = (x, y) => `${r2(x)},${r2(y)}`;

class SB {
  constructor(id) { this.id = id; this.parts = []; this.wires = []; this.flags = []; this.texts = []; this.boxes = []; this.placed = {}; }
  place(ref, x, y, rot = 0, mirror = false) {
    const c = compByRef[ref]; if (!c) throw new Error('yok: ' + ref);
    if (c.sheet !== this.id) throw new Error(`${ref} sayfası ${c.sheet}, ${this.id} değil`);
    const p = { ref, x, y, rot, mirror }; this.parts.push(p); this.placed[ref] = p; return this;
  }
  pinEnd(ref, num) {
    const p = this.placed[ref]; if (!p) throw new Error('yerleştirilmedi: ' + ref);
    const s = symbolFor(compByRef[ref].part);
    const pin = s.pins.find((q) => q.num === String(num)); if (!pin) throw new Error(`${ref} pin ${num} yok`);
    const [dx, dy] = xf(pin.x, pin.y, p.rot, p.mirror);
    return { x: r2(p.x + dx), y: r2(p.y + dy), dir: xfDir(pin.dir, p.rot, p.mirror) };
  }
  pinOfNet(ref, net) {
    const c = compByRef[ref];
    const e = Object.entries(c.pins).find(([, n]) => n === net); if (!e) throw new Error(`${ref} üzerinde ${net} yok`);
    return e[0];
  }
  /** 2 pinli parçayı dikey yerleştir: topNet'e bağlı pin üstte */
  vert(ref, x, y, topNet) {
    const c = compByRef[ref];
    const s = symbolFor(c.part);
    const leftPin = s.pins.find((q) => q.dir === 'L').num;
    const topIsLeft = c.pins[leftPin] === topNet;
    return this.place(ref, x, y, topIsLeft ? 90 : 270);
  }
  /** 2 pinli parçayı yatay yerleştir: leftNet'e bağlı pin solda */
  horiz(ref, x, y, leftNet) {
    const c = compByRef[ref];
    const s = symbolFor(c.part);
    const leftPin = s.pins.find((q) => q.dir === 'L').num;
    return this.place(ref, x, y, c.pins[leftPin] === leftNet ? 0 : 180);
  }
  wire(...pts) { for (let i = 0; i < pts.length - 1; i++) this.wires.push([pts[i].map(r2), pts[i + 1].map(r2)]); return this; }
  /** pin ucundan başlayarak tel çiz */
  w(refPin, ...pts) { const [ref, num] = refPin.split('.'); const e = this.pinEnd(ref, num); return this.wire([e.x, e.y], ...pts); }
  /** iki pin arası L-yol ('hv': önce yatay) */
  conn(a, b, mode = 'hv') {
    const [ra, na] = a.split('.'), [rb, nb] = b.split('.');
    const pa = this.pinEnd(ra, na), pb = this.pinEnd(rb, nb);
    if (pa.x === pb.x || pa.y === pb.y) return this.wire([pa.x, pa.y], [pb.x, pb.y]);
    const mid = mode === 'hv' ? [pb.x, pa.y] : [pa.x, pb.y];
    return this.wire([pa.x, pa.y], mid, [pb.x, pb.y]);
  }
  /** Thevenin yığını: üst parça (ray) – düğüm – alt parça (GND); düğüme tel + etiket */
  stack(top, bot, x, yJ, net, labelDir = 'L', stub = 5.08) {
    this.vert(top, x, yJ - 3.81, this.otherNet(top, net));
    this.vert(bot, x, yJ + 3.81, net);
    const lx = labelDir === 'L' ? x - stub : x + stub;
    this.wire([x, yJ], [lx, yJ]);
    this.flag(net, lx, yJ, labelDir);
    return this;
  }
  otherNet(ref, net) { return Object.values(compByRef[ref].pins).find((n) => n !== net); }
  flag(net, x, y, dir = 'U') { this.flags.push({ net, x: r2(x), y: r2(y), dir, explicit: true }); return this; }
  text(x, y, s, size = 1.8, opts = {}) { this.texts.push({ x, y, s, size, ...opts }); return this; }
  box(x1, y1, x2, y2, title) { this.boxes.push({ x1, y1, x2, y2, title }); return this; }
  /** dekuplaj sırası: her biri dikey, yüksek potansiyelli net üstte */
  row(refs, x0, y, dx = 7.62) {
    refs.forEach((r, i) => {
      const nets = Object.values(compByRef[r].pins);
      const top = nets.slice().sort((a, b) => (POT[b] ?? 0) - (POT[a] ?? 0))[0];
      this.vert(r, x0 + i * dx, y, top);
    });
    return this;
  }
}
const U = 2.54;

// ============================================================================
// SAYFA YERLEŞİMLERİ — konumlar entegre pin uçlarından türetilir
// ============================================================================
SB.prototype.horizAt = function (ref, xLeft, y, leftNet) { return this.horiz(ref, xLeft + 3.81, y, leftNet); };
SB.prototype.vertAt = function (ref, x, yTop, topNet) { return this.vert(ref, x, yTop + 3.81, topNet); };
SB.prototype.vertAbove = function (ref, x, yBot, botNet) { return this.vert(ref, x, yBot - 3.81, this.otherNet(ref, botNet)); };
SB.prototype.placePin = function (ref, num, x, y) {
  const sym = symbolFor(compByRef[ref].part); const pin = sym.pins.find((q) => q.num === String(num));
  return this.place(ref, r2(x - pin.x), r2(y - pin.y));
};
SB.prototype.P = function (refPin) { const [r, n] = refPin.split('.'); return this.pinEnd(r, n); };

function sheetPWR() {
  const S = new SB('PWR');
  // ---------------------------------------------------------------- A: giriş koruma + L78M05
  const yA = 25.4;
  S.box(7.62, 12.7, 96.52, 48.26, '12 V giriş: PTC (F1) + TVS (U28)');
  S.place('U5', 15.24, yA + 2.54, 180);
  S.horizAt('F1', 25.4, yA, 'VIN_RAW'); S.wire([S.P('U5.2').x, yA], [25.4, yA]);
  S.vertAt('U28', 40.64, yA, '+12V'); S.vertAt('C64', 53.34, yA, '+12V'); S.vertAt('C62', 63.5, yA, '+12V');
  S.wire([33.02, yA], [76.2, yA]); S.flag('+12V', 76.2, yA, 'R');
  S.text(10.16, 44.45, 'Ters polarite: TVS iletir → PTC atar. SMBJ15A: VRWM 15 V, VC 24.4 V', 1.3);
  S.box(99.06, 12.7, 200.66, 48.26, 'L78M05 → +5 V analog (OPA141 V+, LMH7322 VCCI)');
  S.place('U12', 142.24, yA + 1.27);
  S.flag('+12V', 104.14, yA, 'L'); S.wire([104.14, yA], [S.P('U12.1').x, yA]);
  S.vertAt('C61', 111.76, yA, '+12V'); S.vertAt('C20', 121.92, yA, '+12V');
  const xi = S.P('U12.1').x, xo = S.P('U12.3').x;
  S.horizAt('D12', xi, yA - 7.62, '+12V'); S.wire([xi, yA - 7.62], [xi, yA]); S.wire([xi + 7.62, yA - 7.62], [xo, yA - 7.62], [xo, yA]);
  S.vertAt('C19', 157.48, yA, '+5V'); S.vertAt('C60', 167.64, yA, '+5V');
  S.vertAt('LED1', 177.8, yA, '+5V'); S.vertAt('R45', 177.8, yA + 7.62, 'LED1_K');
  S.wire([xo, yA], [190.5, yA]); S.flag('+5V', 190.5, yA, 'R');
  S.text(102, 45.72, 'L78M05 DPAK: 1=IN 2=GND(tab) 3=OUT · kayıp ≈0.11 W', 1.3);

  // ---------------------------------------------------------------- B: LM2596 düşürücü + LC
  const yB = 66.04;
  S.box(7.62, 50.8, 200.66, 96.52, 'U29 LM2596 DÜŞÜRÜCÜ (YENİ): +12 V → +5.08 V, LC son filtre → +5V0F');
  S.place('U29', 60.96, yB + 3.81);
  S.flag('+12V', 15.24, yB, 'L'); S.wire([15.24, yB], [S.P('U29.1').x, yB]);
  S.vertAt('C82', 25.4, yB, '+12V'); S.vertAt('C83', 35.56, yB, '+12V');
  const so = S.P('U29.2').x;
  S.vertAt('D16', 81.28, yB, 'SW_P');
  S.horizAt('L4', 91.44, yB, 'SW_P'); S.wire([so, yB], [91.44, yB]);
  S.vertAt('C84', 109.22, yB, '+5V0'); S.vertAt('C85', 119.38, yB, '+5V0');
  S.vertAt('R86', 129.54, yB, '+5V0'); S.vertAt('R87', 129.54, yB + 7.62, 'FB_P2'); S.vertAt('R85', 129.54, yB + 15.24, 'FB_P');
  S.horizAt('L5', 144.78, yB, '+5V0'); S.wire([99.06, yB], [144.78, yB]);
  S.vertAt('C86', 160.02, yB, '+5V0F'); S.vertAt('C87', 170.18, yB, '+5V0F'); S.vertAt('C88', 180.34, yB, '+5V0F');
  S.wire([152.4, yB], [190.5, yB]); S.flag('+5V0F', 190.5, yB, 'R');
  S.text(12, 93.98, 'VOUT = 1.23·(1 + (R86+R87)/R85) = 1.23·(1 + 14.7k/4.7k) = 5.08 V · L4 100 µH: ΔI ≈ 0.20 A (CCM) · LC 22 µH/100 µF ∥ 4.7 µF', 1.3);

  // ---------------------------------------------------------------- C: LM1085 (+3V3 RF) + AZ1117 (+3V3D)
  const yC = 114.3;
  S.box(7.62, 101.6, 116.84, 140.97, 'U25 LM1085 → +3.365 V RF/ECL/saat rayı (+3V3)');
  S.flag('+5V0F', 15.24, yC, 'L');
  S.place('U25', 45.72, yC + 1.27);
  const ai = S.P('U25.3').x, ao = S.P('U25.2').x, aadj = S.P('U25.1');
  S.wire([15.24, yC], [ai, yC]);
  S.horizAt('D6', ai, yC - 7.62, '+5V0F'); S.wire([ai, yC - 7.62], [ai, yC]); S.wire([ai + 7.62, yC - 7.62], [ao, yC - 7.62], [ao, yC]);
  S.vertAt('R54', aadj.x, aadj.y, 'ADJ3'); S.vertAt('R88', aadj.x, aadj.y + 7.62, 'ADJ_M');
  S.vertAt('C66', 33.02, aadj.y, 'ADJ3'); S.wire([33.02, aadj.y], [aadj.x, aadj.y]);
  S.vertAt('R53', 60.96, yC, '+3V3'); S.wire([60.96, yC + 7.62], [60.96, aadj.y], [aadj.x, aadj.y]);
  S.vertAt('C68', 71.12, yC, '+3V3'); S.vertAt('C63', 81.28, yC, '+3V3');
  S.vertAt('LED2', 91.44, yC, '+3V3'); S.vertAt('R48', 91.44, yC + 7.62, 'LED2_K');
  S.wire([ao, yC], [106.68, yC]); S.flag('+3V3', 106.68, yC, 'R');
  S.text(12, 138.43, 'VOUT = 1.25·(1 + 202/120) + 55 µA·202 Ω = 3.365 V · kayıp ≈0.72 W (TO-263, RθJA 40.6 °C/W)', 1.3);
  S.box(121.92, 101.6, 228.6, 140.97, 'U7 AZ1117-3.3 → +3.3 V dijital (+3V3D)');
  S.flag('+5V0F', 127, yC, 'L');
  S.vertAt('C65', 134.62, yC, '+5V0F'); S.vertAt('C12', 144.78, yC, '+5V0F');
  S.place('U7', 165.1, yC + 1.27);
  const bi = S.P('U7.3').x, bo = S.P('U7.2').x;
  S.wire([127, yC], [bi, yC]);
  S.horizAt('D11', bi, yC - 7.62, '+5V0F'); S.wire([bi, yC - 7.62], [bi, yC]); S.wire([bi + 7.62, yC - 7.62], [bo, yC - 7.62], [bo, yC]);
  S.vertAt('C69', 180.34, yC, '+3V3D'); S.vertAt('C13', 190.5, yC, '+3V3D');
  S.vertAt('LED4', 200.66, yC, '+3V3D'); S.vertAt('R47', 200.66, yC + 7.62, 'LED4_K');
  S.wire([bo, yC], [213.36, yC]); S.flag('+3V3D', 213.36, yC, 'R');
  S.text(125, 138.43, 'AZ1117 SOT-223: 1=GND 2=OUT(tab) 3=IN · COUT ≥ 10 µF, ESR < 20 Ω', 1.3);

  // ---------------------------------------------------------------- D: LM2596 ters çevirici + LC + MC79M05
  const yD = 152.4;
  S.box(7.62, 142.24, 142.24, 179.07, 'U14 LM2596 TERS ÇEVİRİCİ: +12 V → −8.12 V');
  S.box(144.78, 142.24, 271.78, 163.83, 'LC son filtre + MC79M05 → −5 V (OPA141 V−, LMH7322 VEE)');
  S.flag('+12V', 15.24, yD, 'L');
  S.vertAt('C21', 22.86, yD, '+12V'); S.vertAt('C22', 33.02, yD, '+12V'); S.vertAt('C89', 43.18, yD, '+12V'); S.vertAt('C24', 53.34, yD, '+12V');
  S.place('U14', 76.2, yD + 3.81);
  S.wire([15.24, yD], [S.P('U14.1').x, yD]);
  const no = S.P('U14.2').x;
  S.vertAt('D1', 93.98, yD, 'SW_N'); S.vertAt('L2', 104.14, yD, 'SW_N');
  S.wire([no, yD], [104.14, yD]);
  S.vertAbove('R25', 116.84, yD + 10.16, 'FB_N'); S.vertAt('R24', 116.84, yD + 10.16, 'FB_N');
  S.vertAt('C25', 127, yD + 2.54, 'GND'); S.vertAt('C23', 137.16, yD + 2.54, 'GND');
  S.flag('-8V', 147.32, yD, 'L'); S.horizAt('L1', 152.4, yD, '-8V'); S.wire([147.32, yD], [152.4, yD]);
  S.vertAt('C29', 165.1, yD, '-8VF'); S.vertAt('C26', 175.26, yD, '-8VF'); S.vertAt('C81', 185.42, yD, '-8VF');
  S.vertAt('D14', 193.04, yD, '-8VF');
  S.place('U16', 210.82, yD + 1.27);
  const ni = S.P('U16.2').x, nout = S.P('U16.3').x;
  S.wire([160.02, yD], [ni, yD]);
  S.horizAt('D13', ni, yD - 7.62, '-8VF'); S.wire([ni, yD - 7.62], [ni, yD]); S.wire([ni + 7.62, yD - 7.62], [nout, yD - 7.62], [nout, yD]);
  S.vertAt('D15', 226.06, yD, '-5V'); S.vertAt('C59', 236.22, yD, '-5V'); S.vertAt('C30', 246.38, yD, '-5V');
  S.wire([246.38, yD], [246.38, yD - 7.62]); S.horizAt('R46', 246.38, yD - 7.62, '-5V'); S.horizAt('LED3', 254, yD - 7.62, 'LED3_K');
  S.wire([nout, yD], [261.62, yD]); S.flag('-5V', 261.62, yD, 'R');
  S.text(12, 182.88, 'U14 GND (pin 3 + TAB) ve ON/OFF = −8.12 V (sistem GND DEĞİL) · VOUT = −1.23·(1 + 5.6k/1k) = −8.12 V · CIN (C89 ∥ C24) VIN ↔ −VOUT', 1.3, { color: 'warn' });
  S.text(12, 186.69, 'MC79M05 DPAK: 1=GND 2=IN(tab, −8 V!) 3=OUT · D13 giriş kısa devre, D14 giriş ters kenetleme, D15 çıkış kenetleme (açılış)', 1.3);
  return S;
}

function sheetFRONT() {
  const S = new SB('FRONT');
  S.place('U18', 127, 68.58);
  const yR = S.P('U18.8').y;
  S.box(7.62, 20.32, 106.68, 68.58, 'RF giriş (50 Ω): 9.54 dB π-zayıflatıcı (÷3) + 50 Ω sonlandırma (2 × 100 Ω)');
  S.place('RF5', 15.24, yR);
  S.vertAt('R70', 30.48, yR, 'RF_IN'); S.vertAt('R71', 40.64, yR, 'RF_IN');
  S.horizAt('R74', 48.26, yR, 'RF_IN'); S.horizAt('R78', 55.88, yR, 'RF_MID');
  S.wire([S.P('RF5.1').x, yR], [48.26, yR]);
  S.vertAt('R72', 71.12, yR, 'RF_ATT'); S.vertAt('R75', 81.28, yR, 'RF_ATT'); S.vertAt('R76', 91.44, yR, 'RF_ATT');
  S.wire([63.5, yR], [S.P('U18.8').x, yR]);
  S.text(10.16, 25.4, 'Rşönt = 50·(K+1)/(K−1) = 100 Ω (R70 ∥ R71 = 2×200 Ω) · Rseri = 50·(K²−1)/(2K) = 66.7 Ω → R74 + R78 = 66 Ω', 1.25);
  S.text(10.16, 29.21, 'Zin = 49.75 Ω, A = 9.51 dB · ±6.144 V tam ölçek → INA+ ±2.048 V · DC tam ölçekte: R70/R71 189 mW (1/4 W), R74/R78 126 mW (1/3 W)', 1.25);
  S.text(10.16, 33.02, 'R75 ∥ R76 (50 Ω sonlandırma) U18 pin 8\'e EN YAKIN; R72 ondan önce', 1.25, { color: 'warn' });
  S.box(7.62, 71.12, 96.52, 121.92, 'LE / LE̅ Thevenin (130/82 Ω = 50.3 Ω @ 1.276 V) — U18 pin 2/3 dibinde');
  S.stack('R30', 'R31', 25.4, 93.98, 'LE', 'L');
  S.stack('R32', 'R33', 50.8, 93.98, 'LE_N', 'L');
  S.text(10.16, 116.84, 'LEA ← EP195 Q (pin 21), LEA̅ ← EP195 Q̅ (pin 20) — kullanıcı şemasında tersti', 1.25, { color: 'warn' });
  S.text(10.16, 120.65, 'LE = 1 → TUT, LE = 0 → İZLE · örnek: gecikmeli saatin YÜKSELEN kenarı', 1.25);
  S.box(7.62, 127, 96.52, 190.5, 'QA/QA̅ → EPT21 Thevenin (U19 girişinde) + B kanalı');
  S.stack('R42', 'R43', 25.4, 147.32, 'CMP_P', 'L');
  S.stack('R40', 'R41', 50.8, 147.32, 'CMP_N', 'L');
  S.vertAt('R79', 71.12, 134.62, '+3V3'); S.vertAt('R66', 71.12, 142.24, 'INBP');
  S.vertAt('R67', 83.82, 142.24, 'INBN');
  S.vertAt('R38', 71.12, 160.02, 'LEBP'); S.vertAt('R39', 83.82, 167.64, 'LEBN');
  S.text(10.16, 182.88, 'RHYSA/RHREFA açık: histerezis yok (R37 kaldırıldı — durum bağımlı eşik hatası olmasın)', 1.25);
  S.text(10.16, 186.69, 'B kanalı: INB+ = +0.16 V (R79/R66), INB− = 0 V (R67), LEB = VCCO, LEB̅ = GND (tut)', 1.25);
  S.box(160.02, 22.86, 287.02, 66.04, 'LMH7322 dekuplajı (pinlere en yakın)');
  S.row(['C34', 'C79', 'C35', 'C80'], 170.18, 38.1, 10.16);
  S.row(['C36', 'C37'], 218.44, 38.1, 10.16);
  S.row(['C39', 'C38'], 248.92, 38.1, 10.16);
  S.text(162.56, 55.88, 'VCCO (1, 18, 21, 22) = +3V3 · VCCI (5, 14) = +5V · VEE (4, 15) + DAP (25) = −5 V (GND DEĞİL)', 1.25, { color: 'warn' });
  S.text(162.56, 59.69, 'VRI −5.2…+3.0 V · VRID ±1 V (aşınca giriş kenetleme diyotları iletir) · tsLE 95 ps / thLE 29 ps', 1.25);
  return S;
}

function sheetTHR() {
  const S = new SB('THR');
  S.box(7.62, 22.86, 101.6, 76.2, 'MCP1501 2.048 V hassas referans');
  S.place('U9', 50.8, 45.72);
  const y1 = S.P('U9.1').y;
  S.wire([S.P('U9.3').x, S.P('U9.3').y], [S.P('U9.3').x - 2.54, S.P('U9.3').y], [S.P('U9.3').x - 2.54, y1]);
  S.vertAt('C71', 25.4, y1, '+3V3'); S.vertAt('C16', 33.02, y1, '+3V3');
  S.wire([17.78, y1], [S.P('U9.1').x, y1]); S.flag('+3V3', 17.78, y1, 'L');
  const yo = S.P('U9.7').y;
  S.wire([S.P('U9.8').x, S.P('U9.8').y], [S.P('U9.8').x + 2.54, S.P('U9.8').y], [S.P('U9.8').x + 2.54, yo]);
  S.vertAt('C14', 73.66, yo, 'VREF');
  S.wire([S.P('U9.7').x, yo], [88.9, yo]); S.flag('VREF', 88.9, yo, 'R');
  S.text(10.16, 71.12, 'FEEDBACK (8) = OUT (7) · SHDN̅ = VDD · COUT 330 pF (0–1 nF)', 1.3);
  S.box(7.62, 83.82, 101.6, 139.7, 'MCP4921 12-bit DAC (GA=1 → 0…2.0475 V)');
  S.place('U10', 50.8, 109.22);
  S.row(['C17', 'C18'], 20.32, 127, 10.16);
  S.text(10.16, 134.62, 'SPI (yazılımsal): RB0 CS̅, RB1 SCK, RB2 SDI · LDAC̅ = RC5 · komut 0x3000|D', 1.3);
  S.box(109.22, 58.42, 287.02, 139.7, 'OPA141 eşik sürücüsü: VTH = 2.048 − 2·VDAC (−2.048 … +2.048 V), çift geri besleme');
  S.place('U17', 165.1, 101.6);
  const nin = S.P('U17.2'), pin = S.P('U17.3'), out = S.P('U17.6');
  S.horizAt('R26', 127, nin.y, 'VDAC'); S.wire([134.62, nin.y], [nin.x, nin.y]);
  S.flag('VDAC', 119.38, nin.y, 'L'); S.wire([119.38, nin.y], [127, nin.y]);
  S.horizAt('R28', 116.84, pin.y + 7.62, 'VREF'); S.horizAt('R81', 124.46, pin.y + 7.62, 'REF_MID');
  S.wire([132.08, pin.y + 7.62], [149.86, pin.y + 7.62], [149.86, pin.y], [pin.x, pin.y]);
  S.vertAt('R29', 142.24, pin.y + 7.62, 'OPA_INP');
  S.horizAt('C31', 154.94, 86.36, 'OPA_INN');
  S.wire([nin.x - 5.08, nin.y], [nin.x - 5.08, 86.36], [154.94, 86.36]);
  S.wire([162.56, 86.36], [180.34, 86.36], [180.34, out.y]);
  S.horizAt('R36', 182.88, out.y, 'OPA_OUT'); S.wire([out.x, out.y], [182.88, out.y]);
  S.wire([190.5, out.y], [236.22, out.y]); S.flag('VTH', 236.22, out.y, 'R');
  S.horizAt('R80', 154.94, 76.2, 'OPA_INN'); S.horizAt('R27', 162.56, 76.2, 'FB_MID');
  S.wire([nin.x - 5.08, 86.36], [nin.x - 5.08, 76.2], [154.94, 76.2]);
  S.wire([170.18, 76.2], [203.2, 76.2], [203.2, out.y]);
  S.vertAt('C40', 213.36, out.y, 'VTH');
  S.place('TP25', 226.06, out.y, 0);
  S.row(['C33', 'C32'], 254, 99.06, 10.16);
  S.text(111.76, 121.92, 'DC geri besleme (R27+R80) R36 SONRASI VTH düğümünden → LMH7322 giriş kenetleme akımının R36\'daki IR hatası döngüde düzelir', 1.25);
  S.text(111.76, 125.73, 'AC geri besleme C31 (100 pF C0G) op-amp çıkışından · benzetim: faz payı ≈ 90°, tepe yok, −3 dB ≈ 110 kHz', 1.25);
  S.text(111.76, 129.54, 'V+ = 2.048·R29/(R28+R81+R29) = 0.683 V · tüm kazanç dirençleri %1 (0805 10 kΩ)', 1.25);
  S.text(111.76, 133.35, 'C40 (10 nF) ve VTH izi LMH7322 INA− (pin 7) dibine', 1.25, { color: 'warn' });
  return S;
}

function sheetCLK() {
  const S = new SB('CLK');
  // tetik girişi
  S.box(7.62, 15.24, 96.52, 58.42, 'Tetik girişi (yüksek empedans, ≤ 18 MHz) + Schmitt tampon');
  const yT = 33.02;
  S.place('RF3', 15.24, yT);
  S.horizAt('R82', 25.4, yT, 'TRIG_IN'); S.wire([S.P('RF3.1').x, yT], [25.4, yT]);
  S.vertAt('R83', 38.1, yT, 'TRIG_A');
  S.place('U1', 60.96, yT);
  S.wire([33.02, yT], [S.P('U1.2').x, yT]);
  S.place('TP5', 48.26, yT - 2.54, 90);
  S.horizAt('R77', 73.66, yT, 'TRIG_Y'); S.wire([S.P('U1.4').x, yT], [73.66, yT]);
  S.wire([81.28, yT], [88.9, yT]); S.flag('CLK0', 88.9, yT, 'R');
  S.vertAt('C46', 22.86, 43.18, '+3V3D');
  S.text(10.16, 55.88, 'R82: −5 V girişte 20 mA sınırı · R83: açık girişte LOW · R77: kaynak sonlandırma', 1.25);
  // Si53361
  S.box(101.6, 15.24, 287.02, 99.06, 'Si53361: 2:1 MUX (CLK_SEL = RE2: L → tetik, H → PIC) + 8 çıkış');
  S.place('U2', 139.7, 55.88);
  S.place('TP6', 116.84, S.P('U2.5').y - 2.54, 90);
  S.row(['C49', 'C50', 'C47', 'C48'], 111.76, 86.36, 10.16);
  // çıkış pinleri otomatik etiketli; CLK OUT birleştiricileri (R2–R6) ve seri dirençler (R90, R7, R91) ayrı satırlarda
  const yt = 66.04, yb = yt + 7.62;
  ['R2', 'R3', 'R4', 'R5', 'R6'].forEach((r, i) => S.vertAt(r, 175.26 + i * 10.16, yt, compByRef[r].pins[1]));
  S.wire([175.26, yb], [243.84, yb]);
  S.place('TP4', 226.06, yb + 2.54, 90);
  S.place('RF4', 248.92, yb, 180);
  S.text(170.18, 58.42, 'CLK OUT: 5 × (220 + ≈17) Ω ∥ ≈ 47 Ω kaynak → 50 Ω yükte ≈ 1.7 Vpp', 1.25);
  [['R90', 'Q1_S'], ['R7', 'Q2_S'], ['R91', 'Q0_S']].forEach(([r, n], i) => S.vertAt(r, 175.26 + i * 15.24, 83.82, n));
  S.place('TP18', 228.6, 91.44, 0); S.place('TP3', 248.92, 91.44, 0);
  S.text(170.18, 25.4, 'Q3, Q4, Q5, Q6, Q7 → 220 Ω → CLK OUT · Q1 → R90 → COMP_CLK (DFF saati)', 1.25);
  S.text(170.18, 29.21, 'Q2 → R7 → LVELT20 · Q0 → R91 → PIC RC0/T1CKI · Rs = 33 Ω (datasheet)', 1.25);
  S.text(170.18, 33.02, 'EP (17) + GND (1, 9) → GND · OE → +3V3 · CLK_SEL: L → tetik (CLK0)', 1.25);
  // LVELT20 + EP195
  S.box(7.62, 104.14, 187.96, 193.04, 'MC100LVELT20 (LVCMOS → LVPECL) + SY100EP195V gecikme (2.07 + 0…8.69 ns)');
  S.box(190.5, 104.14, 287.02, 162.56, 'EP195 dekuplaj + kontrol pull-down\'ları');
  S.place('U3', 33.02, 134.62);
  S.row(['C51'], 17.78, 119.38);
  S.stack('R9', 'R8', 66.04, 133.35, 'DLY_IN', 'R');
  S.stack('R10', 'R11', 66.04, 162.56, 'DLY_INN', 'R');
  S.place('U8', 160.02, 147.32);
  S.row(['C44', 'C45', 'C42', 'C43'], 223.52, 119.38, 10.16);
  S.row(['R18', 'R19', 'R20', 'R21'], 223.52, 152.4, 10.16);
  S.text(12.7, 181.61, 'IN/I̅N̅ Thevenin 130/82 Ω U8 pin 4/5 dibinde (datasheet Fig. 9-1)', 1.25);
  S.text(12.7, 185.42, 'VCF/VEF/VBB/D10 açık → D[0:9] CMOS eşiği · LEN/SETMIN/SETMAX/E̅N̅ = ECL LOW', 1.25);
  S.text(12.7, 189.23, 'VCC 13, 18, 19, 22 hepsi +3V3 (kullanıcı şemasında 18/19/22 bağlı değildi)', 1.25, { color: 'warn' });
  return S;
}

function sheetLOGIC() {
  const S = new SB('LOGIC');
  S.box(7.62, 22.86, 287.02, 111.76, 'Örnek yakalama: RSPECL → LVCMOS → D flip-flop (saatin düşen kenarında) → PIC RB3');
  S.place('U19', 50.8, 63.5);
  S.horizAt('R52', 76.2, S.P('U19.7').y, 'EPT_Q'); S.wire([S.P('U19.7').x, S.P('U19.7').y], [76.2, S.P('U19.7').y]);
  S.place('U24', 132.08, 63.5);
  S.wire([83.82, S.P('U19.7').y], [101.6, S.P('U19.7').y], [101.6, S.P('U24.1').y], [S.P('U24.1').x, S.P('U24.1').y]);
  S.place('U23', 96.52, 86.36);
  S.wire([S.P('U23.4').x, S.P('U23.4').y], [110.49, S.P('U23.4').y], [110.49, S.P('U24.2').y], [S.P('U24.2').x, S.P('U24.2').y]);
  S.row(['C41'], 25.4, 38.1);
  S.row(['C55', 'C56', 'C57', 'C58'], 170.18, 45.72, 10.16);
  S.text(12.7, 101.6, 'Zamanlama: örnek t = d (LE yükselen), karşılaştırıcı d … T/2+d arası TUTAR; DFF T/2 + δ (δ = LVC1G04 0.7–3.3 ns) anında yakalar', 1.25);
  S.text(12.7, 105.41, 'Kurulum: d_maks + 0.9 + 2.95 + 1.3 ns ≤ T/2 + 0.7 ns → f_tetik ≤ 18.8 MHz (en kötü, %40 görev) · Tutma: kod ≥ 120 (d ≥ 2.9 ns)', 1.25, { color: 'warn' });
  return S;
}

function sheetMCU() {
  const S = new SB('MCU');
  S.place('U6', 147.32, 99.06);
  S.row(['C53', 'C54'], 101.6, 30.48, 10.16);
  // osilatör
  S.box(7.62, 15.24, 81.28, 58.42, '8 MHz osilatör → CLKIN (ECH + 4×PLL = 32 MHz)');
  S.place('U20', 40.64, 35.56);
  S.vertAt('C52', 20.32, 40.64, '+3V3D');
  S.place('TP19', 63.5, S.P('U20.3').y - 2.54, 0);
  S.horizAt('R89', 55.88, 50.8, 'CLKOUT_MCU');
  S.text(10.16, 55.88, 'R89: RA6/CLKOUT (8 MHz) → Si53361 CLK1', 1.25);
  // Snap
  S.box(7.62, 63.5, 81.28, 119.38, 'MPLAB Snap (PG164100) — 1×8, pin 1 ▲');
  S.place('U11', 50.8, 73.66);
  S.vertAt('R44', 22.86, 76.2, '+3V3D');
  S.place('TP13', 22.86, 101.6, 0); S.place('TP14', 38.1, 106.68, 0); S.place('TP15', 53.34, 106.68, 0);
  S.text(10.16, 116.84, '1 MCLR · 2 VDD · 3 GND · 4 PGD (RB7) · 5 PGC (RB6) · 6–8 boş · yalnız LVP', 1.25);
  // UART
  S.box(7.62, 124.46, 81.28, 190.5, 'CP2102 USB-TTL (HW-598) — 1×5 dişi');
  S.place('U22', 50.8, 134.62);
  S.horizAt('R51', 15.24, 160.02, 'UART_TXD'); S.horizAt('R50', 15.24, 170.18, 'PIC_TX');
  S.place('TP16', 48.26, 162.56, 0); S.place('TP17', 63.5, 162.56, 0);
  S.text(10.16, 182.88, 'Modül sırası: 1 3V3 · 2 TXD · 3 RXD · 4 GND · 5 +5V (3V3/+5V karta bağlanmaz)', 1.25);
  // OLED
  S.box(203.2, 15.24, 287.02, 109.22, 'OLED 2.42" SSD1309 (I²C 0x3C) — 1×7');
  S.place('H1', 266.7, 27.94);
  S.horizAt('L3', 215.9, 25.4, '+3V3D');
  S.row(['C72', 'C73'], 215.9, 38.1, 10.16);
  S.row(['R55', 'R56'], 215.9, 58.42, 10.16);
  S.horizAt('R58', 233.68, 71.12, 'SCL'); S.horizAt('R57', 233.68, 78.74, 'SDA');
  S.horizAt('R84', 233.68, 86.36, 'OLED_RES_MCU');
  S.vertAt('R59', 215.9, 88.9, '+3V3D'); S.vertAt('C74', 226.06, 93.98, 'OLED_RES');
  S.text(205.74, 106.68, '1 GND · 2 VCC · 3 SCL · 4 SDA · 5 RES · 6 DC = GND · 7 CS = GND', 1.25);
  // pot + LED + delikler
  S.box(203.2, 114.3, 287.02, 163.83, 'Potlar (AN0/AN1), durum LED\'i, montaj delikleri, TP20');
  S.place('U26', 220.98, 121.92); S.horizAt('R68', 236.22, 125.73, 'POT1_W'); S.vertAt('C78', 254, 125.73, 'POT1');
  S.wire([220.98, 125.73], [236.22, 125.73]); S.wire([243.84, 125.73], [254, 125.73]);
  S.place('U27', 220.98, 139.7); S.horizAt('R69', 236.22, 143.51, 'POT2_W'); S.vertAt('C77', 254, 143.51, 'POT2');
  S.wire([220.98, 143.51], [236.22, 143.51]); S.wire([243.84, 143.51], [254, 143.51]);
  S.vertAt('LED5', 274.32, 121.92, 'LED5_A'); S.vertAt('R49', 274.32, 129.54, 'LED5_K');
  ['SCREW1', 'SCREW2', 'SCREW3', 'SCREW4', 'SCREW5'].forEach((h, i) => S.place(h, 210.82 + i * 7.62, 152.4));
  S.place('TP20', 266.7, 149.86, 0);
  S.text(101.6, 147.32, 'RA6/CLKOUT → CLK1 · RC0/T1CKI ← Si53361 Q5 · RB3 ← DFF Q', 1.25);
  S.text(101.6, 151.13, 'RD0–7 + RE0–1 → gecikme kodu D0–D9 · RE2 → CLK_SEL', 1.25);
  S.text(101.6, 154.94, 'Boş: RA2, RA3, RA5, RB4, RB5, RC2 → firmware: dijital çıkış LOW', 1.25, { color: 'warn' });
  S.text(101.6, 158.75, 'ANSELx = 0 · VCAPEN = 11 · LVP = 1 · FOSC = ECH, PLLEN = 1', 1.25, { color: 'warn' });
  return S;
}

function onSeg(px, py, [a, b]) {
  const [x1, y1] = a, [x2, y2] = b;
  if (x1 === x2 && Math.abs(px - x1) < 1e-6) return py >= Math.min(y1, y2) - 1e-6 && py <= Math.max(y1, y2) + 1e-6;
  if (y1 === y2 && Math.abs(py - y1) < 1e-6) return px >= Math.min(x1, x2) - 1e-6 && px <= Math.max(x1, x2) + 1e-6;
  return false;
}

function resolve(S) {
  const pins = [];   // {ref,num,net,x,y,dir,nc}
  for (const p of S.parts) {
    const c = compByRef[p.ref];
    const s = symbolFor(c.part);
    for (const pin of s.pins) {
      const e = S.pinEnd(p.ref, pin.num);
      pins.push({ ref: p.ref, num: pin.num, name: pin.name, net: c.pins[pin.num] ?? null, ...e });
    }
  }
  // --- ön geçiş: bitişik, telsiz, aynı güç netindeki pinleri baraya birleştir
  {
    const touches = (p) => S.wires.some((w) => onSeg(p.x, p.y, w));
    const cand = pins.filter((p) => p.net && POWER_NETS.has(p.net) && !touches(p));
    const runs = new Map();
    for (const p of cand) {
      const vertical = p.dir === 'U' || p.dir === 'D';
      const k = `${p.net}|${p.dir}|${vertical ? r2(p.y) : r2(p.x)}`;
      if (!runs.has(k)) runs.set(k, []);
      runs.get(k).push(p);
    }
    for (const arr of runs.values()) {
      if (arr.length < 2) continue;
      const vertical = arr[0].dir === 'U' || arr[0].dir === 'D';
      const along = (p) => (vertical ? p.x : p.y);
      arr.sort((a, b) => along(a) - along(b));
      // ardışık parçalara böl (aralık ≤ 5.08 ve arada başka pin yok)
      let seg = [arr[0]];
      const flush = () => {
        if (seg.length >= 2) {
          const [dx, dy] = DIRV[seg[0].dir];
          const ends = seg.map((p) => [r2(p.x + dx * 2.54), r2(p.y + dy * 2.54)]);
          seg.forEach((p, i) => S.wires.push([[p.x, p.y], ends[i]]));
          S.wires.push([ends[0], ends[ends.length - 1]]);
          const mid = ends[Math.ceil((ends.length - 1) / 2)];
          S.flags.push({ net: seg[0].net, x: mid[0], y: mid[1], dir: seg[0].dir, explicit: true, merged: true });
        }
      };
      for (let i = 1; i < arr.length; i++) {
        const a = arr[i - 1], b = arr[i];
        const gap = along(b) - along(a);
        const between = pins.some((q) => q !== a && q !== b && q.dir === a.dir && (vertical ? r2(q.y) === r2(a.y) : r2(q.x) === r2(a.x)) && along(q) > along(a) && along(q) < along(b));
        // bara hattı (saplama uçları) üzerinde yabancı pin ucu / tel ucu olmamalı
        const [ddx, ddy] = DIRV[a.dir];
        const busA = [r2(a.x + ddx * 2.54), r2(a.y + ddy * 2.54)], busB = [r2(b.x + ddx * 2.54), r2(b.y + ddy * 2.54)];
        const foreign = pins.some((q) => q.net !== a.net && onSeg(q.x, q.y, [busA, busB])) || S.wires.some((w) => onSeg(w[0][0], w[0][1], [busA, busB]) || onSeg(w[1][0], w[1][1], [busA, busB]));
        if (gap <= 10.17 && !between && !foreign) seg.push(b); else { flush(); seg = [b]; }
      }
      flush();
    }
  }
  // union-find düğümleri: pin uçları + tel köşeleri + bayraklar
  const parent = new Map();
  const find = (k) => { while (parent.get(k) !== k) { parent.set(k, parent.get(parent.get(k))); k = parent.get(k); } return k; };
  const uni = (a, b) => { parent.set(find(a), find(b)); };
  const addPt = (x, y) => { const k = key(x, y); if (!parent.has(k)) parent.set(k, k); return k; };
  pins.forEach((p) => addPt(p.x, p.y));
  S.wires.forEach(([a, b]) => { addPt(...a); addPt(...b); });
  S.flags.forEach((f) => addPt(f.x, f.y));
  const pts = [...parent.keys()].map((k) => { const [x, y] = k.split(',').map(Number); return { k, x, y }; });
  const degree = new Map(pts.map((p) => [p.k, 0]));
  for (const w of S.wires) {
    const ka = key(...w[0]), kb = key(...w[1]);
    uni(ka, kb);
    for (const p of pts) if (p.k !== ka && p.k !== kb && onSeg(p.x, p.y, w)) { uni(p.k, ka); degree.set(p.k, degree.get(p.k) + 2); }
    degree.set(ka, degree.get(ka) + 1); degree.set(kb, degree.get(kb) + 1);
  }
  // pin ucu teması (aynı nokta) zaten aynı anahtar
  // gruplar
  const groups = new Map();
  for (const p of pins) {
    if (p.net == null) continue;
    const g = find(key(p.x, p.y));
    if (!groups.has(g)) groups.set(g, { id: g, pins: [], nets: new Set(), flags: [] });
    groups.get(g).pins.push(p); groups.get(g).nets.add(p.net);
  }
  for (const f of S.flags) {
    const g = find(key(f.x, f.y));
    if (!groups.has(g)) groups.set(g, { id: g, pins: [], nets: new Set(), flags: [] });
    groups.get(g).flags.push(f); groups.get(g).nets.add(f.net);
  }
  const errors = [];
  // ızgara (1.27 mm) ve dik açılı tel kuralı — KiCad bağlantı ızgarası
  const offG = (v) => Math.abs(v / G - Math.round(v / G)) > 1e-3;
  for (const p of pins) if (offG(p.x) || offG(p.y)) errors.push(`${S.id}: pin ucu ızgara dışı → ${p.ref}.${p.num} (${p.x}, ${p.y})`);
  for (const w of S.wires) {
    if (w[0][0] !== w[1][0] && w[0][1] !== w[1][1]) errors.push(`${S.id}: çapraz tel (${w[0]} → ${w[1]})`);
    for (const e of w) if (offG(e[0]) || offG(e[1])) errors.push(`${S.id}: tel ucu ızgara dışı (${e})`);
  }
  for (const f of S.flags) if (offG(f.x) || offG(f.y)) errors.push(`${S.id}: etiket ızgara dışı ${f.net} (${f.x}, ${f.y})`);
  for (const g of groups.values()) if (g.nets.size > 1) errors.push(`${S.id}: tel ile kısa devre → ${[...g.nets].join(' ↔ ')} (${g.pins.map((p) => p.ref + '.' + p.num).join(', ')})`);
  // tel ile bağlı ama farklı nette olmaması gereken NC pin
  for (const p of pins) if (p.net == null && S.wires.some((w) => onSeg(p.x, p.y, w))) errors.push(`${S.id}: NC pine tel bağlı → ${p.ref}.${p.num}`);

  // sarkık tel uçları: başka tel, pin veya bayrakla buluşmayan uç
  for (const w of S.wires) for (const e of w) {
    const k = key(...e);
    const n = S.wires.filter((v) => v !== w && (key(...v[0]) === k || key(...v[1]) === k || onSeg(e[0], e[1], v))).length
      + pins.filter((p) => key(p.x, p.y) === k).length + S.flags.filter((f) => key(f.x, f.y) === k).length;
    if (n === 0) errors.push(`${S.id}: sarkık tel ucu (${k}) — hiçbir pine/tele/etikete bağlı değil`);
  }
  // etiket / güç sembolü üretimi
  const flags = S.flags.map((f) => ({ ...f, kind: POWER_NETS.has(f.net) ? 'power' : 'label' }));
  const wiredKeys = new Set();
  S.wires.forEach(([a, b]) => { wiredKeys.add(key(...a)); wiredKeys.add(key(...b)); });
  const pinTouchesWire = (p) => S.wires.some((w) => onSeg(p.x, p.y, w));
  const stubs = [];
  for (const g of groups.values()) {
    const net = [...g.nets][0];
    if (g.flags.length) continue;
    const isPower = POWER_NETS.has(net);
    const multi = (NETS.get(net)?.nodes.length || 0) > g.pins.length;
    if (!isPower && !multi) continue;   // grup netin tamamını içeriyor ve tek sayfada
    // grup tek pin ve tel yoksa: pin ucuna saplama + etiket
    const free = g.pins.filter((p) => !pinTouchesWire(p));
    if (free.length) {
      for (const p of free.slice(0, g.pins.length === free.length ? free.length : 1)) {
        // grup tamamen telsizse her pin ayrı grup zaten; burada tek pin
        const [dx, dy] = DIRV[p.dir];
        const L = isPower ? 1.27 : 2.54;
        const sx = r2(p.x + dx * L), sy = r2(p.y + dy * L);
        stubs.push([[p.x, p.y], [sx, sy]]);
        flags.push({ net, x: sx, y: sy, dir: p.dir, kind: isPower ? 'power' : 'label', auto: true });
        break;
      }
    } else {
      // telli grup: en uzun yatay segmentin ortasına etiket
      const ws = S.wires.filter((w) => g.pins.some((p) => onSeg(p.x, p.y, w)) || [...parent.keys()].some(() => false));
      const w = ws.sort((a, b) => Math.abs(b[1][0] - b[0][0]) - Math.abs(a[1][0] - a[0][0]))[0];
      if (w) {
        const mx = Math.round(((w[0][0] + w[1][0]) / 2) / G) * G, my = w[0][1];
        flags.push({ net, x: r2(mx), y: r2(my), dir: 'U', kind: isPower ? 'power' : 'label', auto: true, onWire: true });
      }
    }
  }
  // bağlantı noktaları (junction): derece ≥ 3
  const ptConn = new Map();
  const bump = (k, n = 1) => ptConn.set(k, (ptConn.get(k) || 0) + n);
  [...S.wires, ...stubs].forEach(([a, b]) => { bump(key(...a)); bump(key(...b)); });
  pins.forEach((p) => bump(key(p.x, p.y)));
  flags.forEach((f) => { if (!f.auto || f.onWire) bump(key(f.x, f.y)); });
  for (const p of pts) for (const w of S.wires) if (onSeg(p.x, p.y, w) && key(...w[0]) !== p.k && key(...w[1]) !== p.k) bump(p.k, 2);
  const junctions = [...ptConn.entries()].filter(([, n]) => n >= 3).map(([k]) => k.split(',').map(Number));
  const ncs = pins.filter((p) => p.net == null);
  const netOfPt = (x, y) => { const g = groups.get(find(key(x, y))); return g ? [...g.nets][0] : null; };
  const allWires = [...S.wires, ...stubs].map((w) => ({ a: w[0], b: w[1], net: netOfPt(...w[0]) ?? netOfPt(...w[1]) }));
  const jn = junctions.map(([x, y]) => ({ x, y, net: netOfPt(x, y) }));
  return { pins, wires: allWires, flags, junctions: jn, ncs, errors, groups: [...groups.values()] };
}

// ============================================================================
export function buildSchematic() {
  const builders = { PWR: sheetPWR, FRONT: sheetFRONT, THR: sheetTHR, CLK: sheetCLK, LOGIC: sheetLOGIC, MCU: sheetMCU };
  const sheets = [];
  const errors = [];
  for (const sh of SHEETS) {
    const S = builders[sh.id]();
    const r = resolve(S);
    errors.push(...r.errors);
    sheets.push({ ...sh, parts: S.parts, texts: S.texts, boxes: S.boxes, ...r });
  }
  // başlık bloğu alanı (x ≥ SHEET_W−106, y ≥ SHEET_H−34) ve sayfa sınırları boş olmalı
  const TBX = SHEET_W - 106, TBY = SHEET_H - 34;
  for (const sh of sheets) {
    for (const p of sh.parts) {
      const sy = symbolFor(compByRef[p.ref].part); const b = sy.bbox;
      const pts = [[b.x1, b.y1], [b.x2, b.y1], [b.x1, b.y2], [b.x2, b.y2]].map(([x, y]) => { const [u, v] = xf(x, y, p.rot, p.mirror); return [p.x + u, p.y + v]; });
      const x1 = Math.min(...pts.map((q) => q[0])), x2 = Math.max(...pts.map((q) => q[0])), y1 = Math.min(...pts.map((q) => q[1])), y2 = Math.max(...pts.map((q) => q[1]));
      if (x2 > TBX && y2 > TBY) errors.push(`${sh.id}: ${p.ref} başlık bloğu alanında`);
      if (x1 < 2 || y1 < 2 || x2 > SHEET_W - 2 || y2 > SHEET_H - 2) errors.push(`${sh.id}: ${p.ref} sayfa dışına taşıyor`);
    }
    for (const f of sh.flags) if (f.x > TBX && f.y > TBY) errors.push(`${sh.id}: ${f.net} etiketi başlık bloğu alanında`);
    for (const t of sh.texts) { const w = t.s.length * t.size * 0.62; if (t.x + w > TBX && t.y > TBY - 1) errors.push(`${sh.id}: metin başlık bloğuna taşıyor: "${t.s.slice(0, 30)}…"`); if (t.x + w > SHEET_W - 2) errors.push(`${sh.id}: metin sayfadan taşıyor: "${t.s.slice(0, 30)}…"`); }
    for (const b of sh.boxes) if (b.x2 > TBX && b.y2 > TBY) errors.push(`${sh.id}: kutu başlık bloğu alanına giriyor (${b.title.slice(0, 30)})`);
  }
  // her bileşen yerleştirildi mi?
  const placed = new Set(sheets.flatMap((s) => s.parts.map((p) => p.ref)));
  for (const c of COMPONENTS) if (!placed.has(c.ref)) errors.push(`Şemada yerleştirilmemiş: ${c.ref} (${c.sheet})`);
  return { sheets, errors };
}
export const _test = { SB, resolve };
