// ============================================================================
// ETS-2G — Şema yerleşimi (6 sayfa) + otomatik etiket / güç sembolü / bağlantı noktası
// Koordinatlar mm (y aşağı), 1.27 mm ızgara. Sayfa boyutu 294.64 × 198.12 mm.
// ============================================================================
import { COMPONENTS, NETS, SHEETS, compByRef } from './design.js';
import { symbolFor, xf, xfDir, DIRV, G } from './symbols.js';

export const SHEET_W = 294.64, SHEET_H = 198.12;
export const POWER_NETS = new Set(['GND', '+5V', '+5VA', '+3V3D', '+3V3RF', '-5V', 'VIN', 'VNEG_RAW', 'VNEG_F', 'VIN_SW']);
export const NEG_NETS = new Set(['-5V', 'VNEG_RAW', 'VNEG_F']);
const POT = { '+5V': 5, '+5VA': 5, '+3V3D': 3.3, '+3V3RF': 3.3, VIN: 8.6, VIN_SW: 8.3, GND: 0, '-5V': -5, VNEG_F: -9, VNEG_RAW: -9, VREF: 2.048 };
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
  S.box(7.62, 12.7, 185.42, 48.26, 'Giriş koruma + L7805 (+5 V) + analog ferrit');
  S.place('U1', 114.3, 33.02);
  const yA = S.P('U1.1').y;
  S.place('J1', 15.24, yA + 2.54);
  S.horizAt('F1', 25.4, yA, 'VIN_RAW'); S.wire([S.P('J1.1').x, yA], [25.4, yA]);
  S.horizAt('D1', 38.1, yA, 'VIN_F'); S.wire([33.02, yA], [38.1, yA]);
  S.wire([45.72, yA], [S.P('U1.1').x, yA]);
  S.vertAt('D2', 55.88, yA, 'VIN'); S.vertAt('C1', 66.04, yA, 'VIN'); S.vertAt('C2', 76.2, yA, 'VIN'); S.vertAt('C3', 99.06, yA, 'VIN');
  S.flag('VIN', 86.36, yA, 'U');
  S.vertAt('C4', 129.54, yA, '+5V'); S.vertAt('C5', 139.7, yA, '+5V');
  S.horizAt('FB1', 149.86, yA, '+5V'); S.wire([S.P('U1.3').x, yA], [149.86, yA]);
  S.flag('+5V', 143.51, yA, 'U');
  S.vertAt('C6', 165.1, yA, '+5VA'); S.vertAt('C7', 175.26, yA, '+5VA');
  S.wire([157.48, yA], [179.07, yA]); S.flag('+5VA', 179.07, yA, 'R');
  S.text(95, 18, 'L7805: 1=IN 2=GND 3=OUT (tab=GND)', 1.4);

  S.box(7.62, 53.34, 185.42, 86.36, '3.3 V LDO\'lar (ayrı dijital ve RF/ECL hatları)');
  S.place('U2', 43.18, 68.58);
  const yB = S.P('U2.3').y;
  S.vertAt('C8', 27.94, yB, '+5V'); S.wire([20.32, yB], [S.P('U2.3').x, yB]); S.flag('+5V', 20.32, yB, 'L');
  S.vertAt('C9', 58.42, yB, '+3V3D'); S.vertAt('C10', 68.58, yB, '+3V3D');
  S.wire([S.P('U2.2').x, yB], [73.66, yB]); S.flag('+3V3D', 73.66, yB, 'R');
  S.place('U3', 124.46, 68.58);
  S.vertAt('C11', 109.22, yB, '+5V'); S.wire([101.6, yB], [S.P('U3.3').x, yB]); S.flag('+5V', 101.6, yB, 'L');
  S.vertAt('C12', 139.7, yB, '+3V3RF'); S.vertAt('C13', 149.86, yB, '+3V3RF');
  S.wire([S.P('U3.2').x, yB], [154.94, yB]); S.flag('+3V3RF', 154.94, yB, 'R');
  S.text(12, 83.5, 'LM1117: 1=GND 2=VOUT(=tab) 3=VIN · çıkışta tantal (ESR 0.3–22 Ω) ZORUNLU', 1.4);

  S.box(7.62, 93.98, 248.92, 172.72, 'LM2596 ters çevirici (+VIN → −9.0 V) + LC son filtre + L7905 (−5 V)');
  S.place('U4', 78.74, 114.3);
  const yC = S.P('U4.1').y;
  S.flag('VIN', 15.24, yC, 'L'); S.horizAt('D3', 20.32, yC, 'VIN'); S.wire([15.24, yC], [20.32, yC]);
  S.wire([27.94, yC], [S.P('U4.1').x, yC]);
  S.vertAt('C14', 33.02, yC, 'VIN_SW'); S.vertAt('C15', 43.18, yC, 'VIN_SW'); S.vertAt('C19', 53.34, yC, 'VIN_SW');
  S.flag('VIN_SW', 60.96, yC, 'U');
  S.vertAt('R3', 53.34, yC + 7.62, 'DLY_N');
  const yOn = S.P('U4.5').y, yR3b = yC + 15.24;
  S.vertAt('R4', 60.96, yR3b, 'ONOFF_N');
  S.wire([53.34, yR3b], [60.96, yR3b], [63.5, yR3b], [63.5, yOn], [S.P('U4.5').x, yOn]);
  S.text(15, 100, 'CIN: VIN ↔ −VOUT (IC GND) — TI LM2596 Şekil 8-5', 1.4);
  const xo = S.P('U4.2').x;
  S.vertAbove('D4', 96.52, yC, 'SW_N'); S.vertAbove('L1', 104.14, yC, 'SW_N');
  S.wire([xo, yC], [104.14, yC]);
  const yFb = S.P('U4.4').y;
  S.vertAbove('R2', 111.76, yFb, 'FB_N'); S.vertAt('R1', 111.76, yFb, 'FB_N'); S.vertAbove('C18', 119.38, yFb, 'FB_N');
  S.wire([xo, yFb], [119.38, yFb]);
  S.row(['C16', 'C17', 'D5'], 132.08, 116.84, 12.7);
  S.text(88, 133, '|VOUT| = 1.23·(1 + R2/R1) = 1.23·(1 + 6.34k/1.00k) = 9.03 V', 1.4);
  S.text(88, 137, 'U4 GND pini + TAB = VNEG_RAW (−9 V) · ON/OFF −9 V\'a bağlı (sistem GND\'ye DEĞİL)', 1.4, { color: 'warn' });
  // LC + 7905
  S.place('U5', 205.74, 157.48);
  const yD = S.P('U5.2').y;
  S.flag('VNEG_RAW', 142.24, yD, 'L'); S.horizAt('L2', 147.32, yD, 'VNEG_RAW'); S.wire([142.24, yD], [147.32, yD]);
  S.wire([154.94, yD], [S.P('U5.2').x, yD]);
  S.vertAt('C20', 167.64, yD, 'VNEG_F'); S.vertAt('C21', 177.8, yD, 'VNEG_F'); S.vertAt('C22', 187.96, yD, 'VNEG_F');
  S.flag('VNEG_F', 160.02, yD, 'U');
  S.vertAt('C23', 220.98, yD, '-5V'); S.vertAt('C24', 231.14, yD, '-5V');
  S.wire([S.P('U5.3').x, yD], [238.76, yD]); S.flag('-5V', 238.76, yD, 'R');
  S.text(142, 140, 'L7905: 1=GND 2=IN 3=OUT — TAB = IN (−9 V)! 7805 ile pin sırası FARKLI', 1.4, { color: 'warn' });
  S.text(142, 144, 'LC: L2 22 µH + 220 µF ∥ 10 µF → f0 = 2.2 kHz, Q = 1.2, 150 kHz\'te −45 dB', 1.4);

  S.box(190.5, 12.7, 287.02, 48.26, 'Gösterge LED\'leri');
  S.vertAt('R5', 200.66, 20.32, '+5V'); S.vertAt('LED1', 200.66, 27.94, 'LED1_A');
  S.vertAt('R6', 215.9, 20.32, '+3V3D'); S.vertAt('LED2', 215.9, 27.94, 'LED2_A');
  S.vertAt('R7', 231.14, 20.32, '+3V3RF'); S.vertAt('LED3', 231.14, 27.94, 'LED3_A');
  S.vertAt('LED4', 251.46, 20.32, 'GND'); S.vertAt('R8', 251.46, 27.94, 'LED4_K');
  S.box(190.5, 53.34, 287.02, 86.36, 'Ray ölçüm noktaları (sinyal + GND pedi)');
  ['TP13', 'TP14', 'TP15', 'TP16', 'TP17', 'TP18'].forEach((t, i) => S.place(t, 210.82 + (i % 3) * 27.94, 63.5 + Math.floor(i / 3) * 12.7));
  return S;
}

function sheetFRONT() {
  const S = new SB('FRONT');
  S.place('U9', 101.6, 83.82);
  const yRF = S.P('U9.7').y;
  S.box(7.62, 50.8, 82.55, 81.28, 'RF giriş: 50 Ω, 9.54 dB π-zayıflatıcı (÷3) + alıcıda sonlandırma');
  S.place('J2', 15.24, yRF);
  S.vertAt('R15', 25.4, yRF, 'RF_IN');
  S.horizAt('R16', 33.02, yRF, 'RF_IN'); S.wire([S.P('J2.1').x, yRF], [33.02, yRF]);
  S.wire([40.64, yRF], [S.P('U9.7').x, yRF]);
  S.vertAt('R17', 48.26, yRF, 'RF_ATT');
  S.place('TP1', 60.96, yRF + 2.54, 90);
  S.vertAt('R18', 76.2, yRF, 'RF_ATT');
  S.text(10, 56, 'Rp = 50·(K+1)/(K−1) = 100 Ω · Rs = 50·(K²−1)/(2K) = 66.67 Ω → 66.5 Ω (K = 3)', 1.3);
  S.text(10, 59.5, 'Güç payı: R15 %50 · R16 %33 · R17 %5.6 · R18 %11 (±6.144 V tam ölçek)', 1.3);
  S.text(10, 78, 'R18 (49.9 Ω) LMH7322 INA− (pin 7) pinine EN YAKIN', 1.3, { color: 'warn' });
  S.box(7.62, 88.9, 63.5, 147.32, 'LE / LE̅ Thevenin (130/82 Ω = 50.3 Ω @ 1.276 V) — U9 pinlerinde');
  S.stack('R22', 'R23', 25.4, 106.68, 'LE', 'L');
  S.stack('R24', 'R25', 50.8, 106.68, 'LE_N', 'L');
  S.vertAt('R20', 35.56, 127, 'LEB_PD'); S.vertAt('R21', 50.8, 127, '+3V3RF');
  S.text(10, 144, 'A kanalı RHYSA/RHREFA açık → sıfır histerezis', 1.25);
  S.box(127, 40.64, 287.02, 81.28, 'LMH7322 dekuplajı (pinlere en yakın, 0402) + eşik düğümü HF kondansatörleri');
  S.row(['C28', 'C29', 'C35', 'C30', 'C31', 'C32', 'C37', 'C33', 'C34', 'C36', 'C38', 'C39', 'C40'], 134.62, 57.15, 11.43);
  S.box(127, 88.9, 287.02, 119.38, 'Ölçüm noktaları (sinyal + bitişik GND pedi)');
  S.place('TP2', 152.4, 101.6); S.place('TP3', 185.42, 101.6);
  S.text(130, 130, 'LMH7322: VCCI = +5VA · VCCO = +3V3RF · VEE = −5 V · DAP (25) → −5 V (GND DEĞİL) · B kanalı kullanılmıyor, güvenli bağlı', 1.4, { color: 'warn' });
  S.text(130, 134, 'Latch: LE = 1 → TUT, LE = 0 → İZLE · örnek LE yükselen kenarında (tsLE 95 ps / thLE 29 ps)', 1.4);
  S.text(130, 138, 'LE ← EP14 Q0̅ ve LE̅ ← EP14 Q0 (bilinçli ters faz): saat LOW iken tutar → DFF yakalaması güvenli', 1.4);
  S.text(130, 142, 'C39/C40 (VTH) INA+ pinine, C30–C32 VCCO pinlerine, C28/C29 VCCI pinlerine bitişik yerleştirilir', 1.4);
  return S;
}

function sheetTHR() {
  const S = new SB('THR');
  S.box(7.62, 22.86, 96.52, 66.04, '2.048 V hassas referans');
  S.place('U6', 40.64, 43.18);
  const yR = S.P('U6.1').y;
  S.vertAt('C41', 25.4, yR, '+5VA'); S.wire([17.78, yR], [S.P('U6.1').x, yR]); S.flag('+5VA', 17.78, yR, 'L');
  S.vertAt('C42', 53.34, yR, 'VREF'); S.wire([S.P('U6.2').x, yR], [76.2, yR]); S.flag('VREF', 76.2, yR, 'R');
  S.place('TP12', 66.04, yR + 2.54, 90);
  S.box(7.62, 76.2, 96.52, 132.08, '12-bit SPI DAC (MCP4921, GA=1 → 0…2.0475 V)');
  S.place('U7', 50.8, 101.6);
  S.row(['C43', 'C44'], 20.32, 118.11, 10.16);
  S.box(101.6, 58.42, 241.3, 132.08, 'Bipolar eşik sürücü: VTH = 2·VDAC − VREF (−2.048 … +2.047 V)');
  S.place('U8', 134.62, 101.6);
  const vo = S.P('U7.8'), pin = S.P('U8.3'), nin = S.P('U8.2'), out = S.P('U8.6');
  S.wire([vo.x, vo.y], [68.58, vo.y], [68.58, pin.y], [pin.x, pin.y]); S.flag('VDAC', 64.77, vo.y, 'U');
  S.horizAt('R26', 109.22, nin.y, 'VREF'); S.wire([116.84, nin.y], [nin.x, nin.y]);
  S.wire([104.14, nin.y], [109.22, nin.y]); S.flag('VREF', 104.14, nin.y, 'L');
  S.horizAt('C45', 130.81, 86.36, 'OPA_INN'); S.horizAt('R27', 130.81, 78.74, 'OPA_INN');
  S.wire([121.92, nin.y], [121.92, 78.74], [130.81, 78.74]); S.wire([121.92, 86.36], [130.81, 86.36]);
  S.horizAt('R28', 147.32, out.y, 'OPA_OUT'); S.wire([out.x, out.y], [147.32, out.y]);
  S.wire([138.43, 86.36], [144.78, 86.36], [144.78, out.y]);
  S.wire([138.43, 78.74], [160.02, 78.74], [160.02, out.y]);
  S.wire([154.94, out.y], [190.5, out.y]); S.flag('VTH', 190.5, out.y, 'R');
  S.vertAt('C46', 167.64, out.y, 'VTH');
  S.vertAt('R13', 175.26, out.y, 'VTH'); S.vertAt('R14', 175.26, out.y + 7.62, 'MON_VTH');
  S.wire([175.26, out.y + 7.62], [182.88, out.y + 7.62]); S.flag('MON_VTH', 182.88, out.y + 7.62, 'R');
  S.row(['C47', 'C48'], 210.82, 76.2, 10.16);
  S.place('TP11', 215.9, 114.3);
  S.text(106, 64, 'Çift geri besleme: DC (Rf) VTH düğümünden, AC (Cf) op-amp çıkışından → kelepçe akımı IR hatası döngüde düzelir', 1.3);
  S.text(106, 128, 'Cf ≥ 2·Riso·CL·(1+Rf/Rg)/Rf = 89 pF → 220 pF · faz marjı ≈ 81° · BW 72 kHz · 12-bit yerleşme ≈ 20 µs', 1.3);
  return S;
}

function sheetCLK() {
  const S = new SB('CLK');
  S.box(7.62, 30.48, 144.78, 71.12, 'Harici saat: 50 Ω sonlandırma → AC kuplaj → kelepçe → Schmitt → LVPECL');
  S.place('U10', 91.44, 50.8);
  const y = S.P('U10.2').y;
  S.place('J3', 15.24, y);
  S.vertAt('R29', 25.4, y, 'EXTCLK_IN');
  S.horizAt('C49', 30.48, y, 'EXTCLK_IN'); S.wire([S.P('J3.1').x, y], [30.48, y]);
  S.horizAt('R30', 40.64, y, 'EXTCLK_AC'); S.wire([38.1, y], [40.64, y]);
  S.vertAbove('R31', 50.8, y, 'SCH_IN'); S.vertAt('R32', 55.88, y, 'SCH_IN');
  S.place('D6', 73.66, y - 5.08, 270);
  S.wire([48.26, y], [S.P('U10.2').x, y]);
  S.horizAt('R33', 100.33, y, 'EXT_TTL0'); S.wire([S.P('U10.4').x, y], [100.33, y]);
  S.placePin('U12', '7', 115.57, y);
  S.wire([107.95, y], [S.P('U12.7').x, y]);
  S.place('TP10', 113.03, y + 2.54, 90);
  S.box(7.62, 78.74, 144.78, 111.76, 'MCU saat yolu: PIC CCP1 → MC100EPT20');
  S.place('U13', 121.92, 95.25);
  const ym = S.P('U13.7').y;
  S.horizAt('R34', 97.79, ym, 'MCU_CLK'); S.wire([105.41, ym], [S.P('U13.7').x, ym]);
  S.vertAt('R35', 110.49, ym, 'MCU_TTL');
  S.wire([88.9, ym], [97.79, ym]); S.flag('MCU_CLK', 88.9, ym, 'L');
  S.place('TP9', 63.5, 101.6);
  S.box(149.86, 30.48, 241.3, 111.76, 'MC100LVEP14 1:5 fan-out (2:1 seçici)');
  S.place('U14', 210.82, 71.12);
  const ys = S.P('U14.12').y;
  S.horizAt('R44', 170.18, ys, 'CLKSEL_MCU'); S.wire([177.8, ys], [S.P('U14.12').x, ys]);
  S.vertAt('R45', 186.69, ys, 'CLKSEL');
  S.wire([162.56, ys], [170.18, ys]); S.flag('CLKSEL_MCU', 162.56, ys, 'L');
  S.text(153, 37, 'CLK_SEL: L → CLK0 (MCU) · H → CLK1 (harici) · HIGH = 2.23 V (LVPECL)', 1.3);
  S.text(153, 107, 'Q0 → LE̅, Q0̅ → LE (bilinçli ters faz) · Q1 → yakalama · Q4 → CLK OUT · Q2/Q3 açık', 1.3);
  S.box(7.62, 119.38, 144.78, 170.18, 'EP14 giriş sonlandırmaları (U14 pinlerinde)');
  [['R36', 'R37', 'CLK0_P'], ['R38', 'R39', 'CLK0_N'], ['R40', 'R41', 'CLK1_P'], ['R42', 'R43', 'CLK1_N']].forEach(([a, b, n], i) => S.stack(a, b, 33.02 + i * 30.48, 144.78, n, 'L'));
  S.box(149.86, 119.38, 287.02, 170.18, 'CLK OUT: LVPECL AC-kuplaj (100 nF ∥ 10 µF) → SMA · Q4̅ eş yük');
  const yo = 147.32;
  S.wire([160.02, yo], [181.61, yo]); S.flag('CLKOUT_P', 160.02, yo, 'L');
  S.vertAt('R46', 170.18, yo, 'CLKOUT_P');
  S.horizAt('C58', 181.61, yo, 'CLKOUT_P'); S.horizAt('C59', 181.61, yo - 10.16, 'CLKOUT_P');
  S.wire([177.8, yo], [177.8, yo - 10.16], [181.61, yo - 10.16]);
  S.wire([189.23, yo - 10.16], [193.04, yo - 10.16], [193.04, yo]);
  S.place('J4', 210.82, yo, 180);
  S.wire([189.23, yo], [S.P('J4.1').x, yo]);
  S.wire([228.6, yo], [247.65, yo]); S.flag('CLKOUT_N', 228.6, yo, 'L');
  S.vertAt('R47', 238.76, yo, 'CLKOUT_N');
  S.horizAt('C60', 247.65, yo, 'CLKOUT_N');
  S.vertAt('R48', 261.62, yo, 'CLKOUT_DUM'); S.wire([255.27, yo], [261.62, yo]);
  S.box(248.92, 30.48, 287.02, 111.76, 'Dekuplaj');
  S.row(['C50', 'C51', 'C53'], 256.54, 45.72, 10.16);
  S.row(['C54', 'C55', 'C56', 'C57'], 254, 81.28, 7.62);
  return S;
}

function sheetLOGIC() {
  const S = new SB('LOGIC');
  S.box(7.62, 22.86, 132.08, 81.28, 'Karşılaştırıcı çıkışı → LVTTL (veri yolu)');
  S.place('U11', 86.36, 45.72);
  const q = S.P('U11.7');
  S.horizAt('R53', 96.52, q.y, 'SAMP_TTL'); S.wire([q.x, q.y], [96.52, q.y]);
  S.wire([104.14, q.y], [116.84, q.y]); S.flag('SAMPLE_D', 116.84, q.y, 'R');
  S.stack('R49', 'R50', 25.4, 60.96, 'CMP_P', 'L'); S.stack('R51', 'R52', 50.8, 60.96, 'CMP_N', 'L');
  S.text(12, 78, 'LMH7322 RSPECL: VOH ≈ 2.2 V, VOL ≈ 1.8 V → 50 Ω @ 1.276 V (VCCO − 2 V)', 1.3);
  S.box(7.62, 88.9, 182.88, 157.48, 'Yakalama saati: Q1 → EPT21 → RC gecikme (7.3 ns) → Schmitt inverter → DFF');
  S.place('U15', 86.36, 111.76);
  const qc = S.P('U15.7');
  S.horizAt('R58', 96.52, qc.y, 'CK_TTL'); S.wire([qc.x, qc.y], [96.52, qc.y]);
  S.place('U16', 124.46, qc.y);
  S.vertAt('C63', 110.49, qc.y, 'CK_DLY'); S.wire([104.14, qc.y], [S.P('U16.2').x, qc.y]);
  S.horizAt('R59', 134.62, qc.y, 'DFF_CLK0'); S.wire([S.P('U16.4').x, qc.y], [134.62, qc.y]);
  S.wire([142.24, qc.y], [152.4, qc.y]); S.flag('DFF_CLK', 152.4, qc.y, 'R');
  S.stack('R54', 'R55', 25.4, 127, 'CK_P', 'L'); S.stack('R56', 'R57', 50.8, 127, 'CK_N', 'L');
  S.text(70, 140, 'Setup marjı ≥ +3.9 ns (en kötü durum) · strobe ≤ 27.8 MHz (%50 görev)', 1.3);
  S.text(70, 144, 'Saat LOW iken karşılaştırıcı TUTAR → DFF, tutma fazının başında (+gecikme) yakalar', 1.3);
  S.box(190.5, 22.86, 287.02, 81.28, 'D flip-flop (örnek bitini bir sonraki strobe\'a kadar tutar)');
  S.place('U17', 233.68, 50.8);
  const qq = S.P('U17.5');
  S.horizAt('R60', 246.38, qq.y, 'SAMP_Q0'); S.wire([qq.x, qq.y], [246.38, qq.y]);
  S.wire([254, qq.y], [266.7, qq.y]); S.flag('SAMPLE_Q', 266.7, qq.y, 'R');
  const clr = S.P('U17.6');
  S.wire([clr.x, clr.y], [clr.x, clr.y + 2.54], [clr.x - 5.08, clr.y + 2.54]); S.flag('+3V3D', clr.x - 5.08, clr.y + 2.54, 'L');
  S.horizAt('R61', 212.09, 73.66, 'DFF_CLK');
  S.wire([204.47, 73.66], [212.09, 73.66]); S.flag('DFF_CLK', 204.47, 73.66, 'L');
  S.wire([219.71, 73.66], [229.87, 73.66]); S.flag('STROBE', 229.87, 73.66, 'R');
  S.box(190.5, 88.9, 287.02, 157.48, 'Dekuplaj + ölçüm noktaları');
  S.row(['C61', 'C62', 'C64', 'C65'], 205.74, 104.14, 12.7);
  ['TP4', 'TP5', 'TP6', 'TP7'].forEach((t, i) => S.place(t, 208.28 + i * 20.32, 137.16));
  return S;
}

function sheetMCU() {
  const S = new SB('MCU');
  S.box(60.96, 15.24, 203.2, 152.4, 'PIC18F25K22 — SPI1→DAC · I²C2→OLED · EUSART1→USB-TTL · CCP1→strobe · INT0←senkron · ADC');
  S.place('U18', 130.81, 86.36);
  S.row(['C68', 'C69'], 167.64, 40.64, 10.16);
  S.box(7.62, 15.24, 55.88, 68.58, 'Kristal 16 MHz (×4 PLL = 64 MHz)');
  S.place('Y1', 30.48, 40.64);
  S.w('Y1.1', [17.78, 40.64], [12.7, 40.64]); S.w('Y1.3', [43.18, 40.64], [48.26, 40.64]);
  S.vertAt('C66', 17.78, 40.64, 'OSC1'); S.vertAt('C67', 43.18, 40.64, 'OSC2');
  S.flag('OSC1', 12.7, 40.64, 'L'); S.flag('OSC2', 48.26, 40.64, 'R');
  S.text(10, 63, 'C = 2·(CL − Cstray) = 2·(18 − 5) = 26 → 27 pF', 1.25);
  S.box(7.62, 73.66, 55.88, 152.4, 'Reset + ICSP (RB6/PGC, RB7/PGD, RE3/MCLR)');
  S.vertAt('R62', 17.78, 81.28, '+3V3D');
  S.horizAt('R63', 27.94, 88.9, 'MCLR'); S.wire([17.78, 88.9], [27.94, 88.9]);
  S.place('SW1', 40.64, 93.98, 90); S.wire([35.56, 88.9], [40.64, 88.9]);
  S.flag('MCLR', 22.86, 88.9, 'D');
  S.place('J5', 33.02, 114.3);
  S.box(208.28, 15.24, 287.02, 68.58, 'USB-TTL (FTDI 6-pin sırası, 3.3 V seviye)');
  S.place('J6', 238.76, 25.4);
  S.horizAt('R64', 246.38, 50.8, 'UART_TXD_EXT'); S.horizAt('R65', 246.38, 60.96, 'UART_TX');
  S.text(211, 66, 'J6.3 (VCC) bağlanmaz: kart kendi beslemesiyle çalışır', 1.2);
  S.box(208.28, 73.66, 287.02, 114.3, 'OLED 128×64 SSD1306 (I²C 0x3C)');
  S.place('J7', 228.6, 83.82);
  S.row(['R66', 'R67'], 248.92, 87.63, 10.16);
  S.row(['C70', 'C71'], 269.24, 87.63, 10.16);
  S.box(208.28, 119.38, 287.02, 172.72, 'Enkoder (V/div · T/div · menü) + RC debounce');
  S.place('SW2', 233.68, 132.08);
  S.row(['R68', 'R69', 'R70'], 236.22, 147.32, 12.7);
  S.row(['C72', 'C73', 'C74'], 236.22, 166.37, 12.7);
  S.box(58.42, 157.48, 187.96, 190.5, 'Gerilim izleme (ADC, VREF+ = 2.048 V) + montaj delikleri');
  S.vertAt('R9', 66.04, 165.1, '+5V'); S.vertAt('R10', 66.04, 172.72, 'MON_5V'); S.vertAt('C25', 73.66, 172.72, 'MON_5V');
  S.wire([66.04, 172.72], [78.74, 172.72]); S.flag('MON_5V', 78.74, 172.72, 'R');
  S.vertAt('R11', 99.06, 165.1, 'VREF'); S.vertAt('R12', 99.06, 172.72, 'MON_N5V'); S.vertAt('C26', 106.68, 172.72, 'MON_N5V');
  S.wire([99.06, 172.72], [111.76, 172.72]); S.flag('MON_N5V', 111.76, 172.72, 'R');
  S.vertAt('C27', 127, 168.91, 'MON_VTH');
  S.place('TP8', 149.86, 170.18);
  ['H1', 'H2', 'H3', 'H4'].forEach((h, i) => S.place(h, 160.02 + i * 7.62, 168.91));
  S.box(7.62, 157.48, 55.88, 190.5, 'Firmware notları');
  S.text(10, 166, 'ANSELx ayarla, TRISC4 = 1', 1.2);
  S.text(10, 169.5, 'SPI1 mod 0,0 @ 16 MHz', 1.2);
  S.text(10, 173, 'DAC kelimesi 0x3000 | D', 1.2);
  S.text(10, 176.5, 'CCP1 PWM: f = 16 MHz/(PR2+1)', 1.2);
  S.text(10, 180, 'CONFIG: HSMP + PLLCFG=1, LVP', 1.2);
  return S;
}

// ============================================================================
// ÇÖZÜMLEME: bağlantı grupları, etiketler, güç sembolleri, bağlantı noktaları
// ============================================================================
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
  // her bileşen yerleştirildi mi?
  const placed = new Set(sheets.flatMap((s) => s.parts.map((p) => p.ref)));
  for (const c of COMPONENTS) if (!placed.has(c.ref)) errors.push(`Şemada yerleştirilmemiş: ${c.ref} (${c.sheet})`);
  return { sheets, errors };
}
export const _test = { SB, resolve };
